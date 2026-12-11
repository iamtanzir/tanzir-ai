// JNI bridge: Mr.Robot native on-device inference on top of llama.cpp.
//
// One Engine loads one GGUF model; generation runs on the Java worker thread
// and every decoded token is pushed straight back to JavaScript so the chat
// bubble can stream. No WebGPU, no browser cache, no network.
#include <jni.h>
#include <android/log.h>

#include <atomic>
#include <cstdio>
#include <cstring>
#include <deque>
#include <mutex>
#include <string>
#include <vector>

#include "llama.h"
#include "mtmd.h"
#include "mtmd-helper.h"

#define TAG "MrRobotLlama"
#define LOG_I(...) __android_log_print(ANDROID_LOG_INFO, TAG, __VA_ARGS__)
#define LOG_E(...) __android_log_print(ANDROID_LOG_ERROR, TAG, __VA_ARGS__)

namespace {

struct Engine {
    llama_model * model = nullptr;
    llama_context * ctx = nullptr;
    const llama_vocab * vocab = nullptr;
    int n_ctx = 2048;
    int n_batch = 256;
    std::atomic<bool> stop{false};
    // Tokens currently resident in this context's KV cache (prompt prefix
    // plus everything generated since). Lets follow-up turns reuse the KV
    // prefix instead of re-prefilling the whole conversation every time.
    std::vector<llama_token> past;
    // Vision projector (mtmd context), loaded on demand per model and
    // freed with the engine. nullptr = text-only.
    mtmd_context * vision = nullptr;
    std::string vision_path;
};

void quiet_log(enum ggml_log_level level, const char * text, void * /*user_data*/) {
    if (level == GGML_LOG_LEVEL_ERROR) LOG_E("%s", text);
}

std::once_flag backend_once;

void ensure_backend() {
    std::call_once(backend_once, []() {
        llama_backend_init();
        llama_log_set(quiet_log, nullptr);
    });
}

// Reads the whole prompt as UTF-8 bytes and tokenises it. Returns an empty
// vector when the prompt cannot be tokenised. add_special=true prepends the
// model's BOS token (most chat models were trained with it; without it small
// models drift badly, especially on non-Latin scripts). Templates that
// already start with the BOS token text would then get two — dedupe those.
std::vector<llama_token> tokenize(const llama_vocab * vocab, const std::string & text, bool parse_special) {
    std::vector<llama_token> tokens;
    int32_t n = llama_tokenize(vocab, text.c_str(), (int32_t) text.size(), nullptr, 0, true, parse_special);
    if (n < 0) n = -n;
    if (n <= 0) return tokens;
    tokens.resize((size_t) n);
    int32_t got = llama_tokenize(vocab, text.c_str(), (int32_t) text.size(), tokens.data(), n, true, parse_special);
    if (got < 0) return {};
    tokens.resize((size_t) got);
    const llama_token bos = llama_vocab_bos(vocab);
    if (tokens.size() >= 2 && bos != LLAMA_TOKEN_NULL && tokens[0] == bos && tokens[1] == bos) {
        tokens.erase(tokens.begin());
    }
    return tokens;
}

// Decodes one chunk of tokens. Only the last token asks for logits, exactly
// like llama.cpp's own common_batch_get_one helper.
bool decode_chunk(Engine * e, const llama_token * tokens, int n_tokens) {
    llama_memory_t mem = llama_get_memory(e->ctx);
    llama_batch_ext * batch = llama_batch_ext_init(e->ctx);
    if (!batch) return false;
    llama_pos pos = llama_memory_seq_pos_max(mem, 0) + 1;
    for (int i = 0; i < n_tokens; i++) {
        if (llama_batch_ext_add_token(batch, 0, tokens[i]) < 0) {
            llama_batch_ext_free(batch);
            return false;
        }
        llama_batch_ext_set_pos(batch, i, &pos);
        llama_batch_ext_set_output_logits(batch, i, i == n_tokens - 1);
        pos++;
    }
    int rc = llama_process(e->ctx, LLAMA_PROCESS_TYPE_DECODE, batch);
    llama_batch_ext_free(batch);
    if (rc != 0) {
        LOG_E("llama_process failed: %d", rc);
        return false;
    }
    return true;
}

// Cached interface method so a lambda instance (whose own class does not
// declare onToken) still receives tokens.
jclass g_sink_class = nullptr;
jmethodID g_sink_on_token = nullptr;

// Progress sink (prompt prefill percentage).
jclass g_progress_class = nullptr;
jmethodID g_progress_on_progress = nullptr;

void cache_sink(JNIEnv * env) {
    if (g_sink_on_token) return;
    jclass local = env->FindClass("ai/tanzir/mrrobot/LlamaNativePlugin$TokenSink");
    if (!local) {
        LOG_E("TokenSink interface not found");
        return;
    }
    g_sink_class = (jclass) env->NewGlobalRef(local);
    g_sink_on_token = env->GetMethodID(local, "onToken", "(Ljava/lang/String;)V");
    env->DeleteLocalRef(local);
}

void cache_progress(JNIEnv * env) {
    if (g_progress_on_progress) return;
    jclass local = env->FindClass("ai/tanzir/mrrobot/LlamaNativePlugin$ProgressSink");
    if (!local) {
        LOG_E("ProgressSink interface not found");
        return;
    }
    g_progress_class = (jclass) env->NewGlobalRef(local);
    g_progress_on_progress = env->GetMethodID(local, "onProgress", "(II)V");
    env->DeleteLocalRef(local);
}

void call_progress(JNIEnv * env, jobject sink, int done, int total) {
    if (!sink) return;
    cache_progress(env);
    if (!g_progress_on_progress) return;
    env->CallVoidMethod(sink, g_progress_on_progress, (jint) done, (jint) total);
    if (env->ExceptionCheck()) {
        env->ExceptionClear();
    }
}

// Converts UTF-8 (what llama.cpp emits) to UTF-16 for the JVM. NewStringUTF is
// wrong here: it expects "modified UTF-8" and mangles 4-byte emoji.
jstring utf8_to_jstring(JNIEnv * env, const char * data, size_t len) {
    std::vector<jchar> utf16;
    utf16.reserve(len);
    size_t i = 0;
    while (i < len) {
        unsigned char c = (unsigned char) data[i];
        uint32_t cp;
        size_t extra;
        if (c < 0x80) { cp = c; extra = 0; }
        else if ((c & 0xE0) == 0xC0) { cp = c & 0x1F; extra = 1; }
        else if ((c & 0xF0) == 0xE0) { cp = c & 0x0F; extra = 2; }
        else if ((c & 0xF8) == 0xF0) { cp = c & 0x07; extra = 3; }
        else { i++; continue; } // stray continuation byte: skip it
        if (i + extra >= len) break;
        bool ok = true;
        for (size_t k = 1; k <= extra; k++) {
            unsigned char cc = (unsigned char) data[i + k];
            if ((cc & 0xC0) != 0x80) { ok = false; break; }
            cp = (cp << 6) | (cc & 0x3F);
        }
        if (!ok) { i++; continue; }
        i += extra + 1;
        if (cp >= 0x10000) {
            cp -= 0x10000;
            utf16.push_back((jchar) (0xD800 + (cp >> 10)));
            utf16.push_back((jchar) (0xDC00 + (cp & 0x3FF)));
        } else {
            utf16.push_back((jchar) cp);
        }
    }
    return env->NewString(utf16.data(), (jsize) utf16.size());
}

// Token pieces can split a multi-byte UTF-8 character across two tokens
// (common for Bengali/Devanagari/emoji byte tokens). Converting each piece
// on its own drops the split character — words come out broken. Buffer the
// bytes and only emit complete sequences; the tail completes with the next
// piece, and flush_sink() drains whatever remains at the end.
std::string g_sink_pending;

int utf8_complete_len(const std::string & s) {
    size_t i = 0;
    size_t complete = 0;
    while (i < s.size()) {
        unsigned char c = (unsigned char) s[i];
        size_t need = (c < 0x80) ? 1 : (c & 0xE0) == 0xC0 ? 2 : (c & 0xF0) == 0xE0 ? 3 : (c & 0xF8) == 0xF0 ? 4 : 1;
        if (i + need > s.size()) break;
        i += need;
        complete = i;
    }
    return (int) complete;
}

void call_sink(JNIEnv * env, jobject sink, const char * data, int len) {
    if (!sink || !data || len <= 0) return;
    if (!g_sink_on_token) cache_sink(env);
    if (!g_sink_on_token) return;
    g_sink_pending.append(data, (size_t) len);
    int n = utf8_complete_len(g_sink_pending);
    if (n <= 0) return;
    jstring js = utf8_to_jstring(env, g_sink_pending.data(), (size_t) n);
    g_sink_pending.erase(0, (size_t) n);
    env->CallVoidMethod(sink, g_sink_on_token, js);
    env->DeleteLocalRef(js);
    if (env->ExceptionCheck()) env->ExceptionClear();
}

void flush_sink(JNIEnv * env, jobject sink) {
    if (!sink || g_sink_pending.empty()) return;
    if (!g_sink_on_token) cache_sink(env);
    if (!g_sink_on_token) { g_sink_pending.clear(); return; }
    jstring js = utf8_to_jstring(env, g_sink_pending.data(), g_sink_pending.size());
    g_sink_pending.clear();
    env->CallVoidMethod(sink, g_sink_on_token, js);
    env->DeleteLocalRef(js);
    if (env->ExceptionCheck()) env->ExceptionClear();
}

} // namespace

extern "C" JNIEXPORT jlong JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeLoadModel(JNIEnv * env, jclass /*clazz*/, jstring path,
                                                         jint n_ctx, jint n_threads, jint n_batch) {
    ensure_backend();
    const char * cpath = env->GetStringUTFChars(path, nullptr);
    if (!cpath) return 0;
    std::string file(cpath);
    env->ReleaseStringUTFChars(path, cpath);

    llama_model_params mparams = llama_model_default_params();
    mparams.n_gpu_layers = 0; // CPU only: works on every phone, no Vulkan driver needed
    mparams.use_extra_bufts = false;

    llama_model * model = llama_model_load_from_file(file.c_str(), mparams);
    if (!model) {
        LOG_E("could not load model: %s", file.c_str());
        return 0;
    }

    llama_context_params cparams = llama_context_default_params();
    cparams.n_ctx = (uint32_t) n_ctx;
    cparams.n_batch = (uint32_t) n_batch;
    cparams.n_ubatch = (uint32_t) (n_batch < 512 ? n_batch : 512);
    cparams.n_threads = n_threads;
    cparams.n_threads_batch = n_threads;
    // Quantized KV cache: ~2x decode speed and half the KV RAM on phones,
    // negligible quality cost at Q8_0.
    cparams.type_k = GGML_TYPE_Q8_0;
    cparams.type_v = GGML_TYPE_Q8_0;
    cparams.flash_attn_type = LLAMA_FLASH_ATTN_TYPE_AUTO;
    cparams.no_perf = true;

    llama_context * ctx = llama_init_from_model(model, cparams);
    if (!ctx) {
        LOG_E("could not create context");
        llama_model_free(model);
        return 0;
    }

    Engine * e = new Engine();
    e->model = model;
    e->ctx = ctx;
    e->vocab = llama_model_get_vocab(model);
    e->n_ctx = (int) llama_n_ctx(ctx);
    e->n_batch = n_batch;
    LOG_I("model loaded: %s (n_ctx=%d, threads=%d)", file.c_str(), e->n_ctx, n_threads);
    return (jlong) (intptr_t) e;
}

extern "C" JNIEXPORT void JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeStop(JNIEnv * /*env*/, jclass /*clazz*/, jlong handle) {
    auto * e = (Engine *) (intptr_t) handle;
    if (e) e->stop.store(true);
}

extern "C" JNIEXPORT void JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeFreeModel(JNIEnv * /*env*/, jclass /*clazz*/, jlong handle) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e) return;
    e->stop.store(true);
    if (e->vision) { mtmd_free(e->vision); e->vision = nullptr; }
    if (e->ctx) llama_free(e->ctx);
    if (e->model) llama_model_free(e->model);
    delete e;
}

// KV-cache persistence (one slot per model file, managed by Java):
// [uint32 token_count][uint64 state_bytes][tokens][llama state bytes].
// Restoring sets Engine::past, so the next generate() prefix-reuses the
// restored KV exactly like an in-session follow-up. Any mismatch (other
// model, other n_ctx, corrupt file) simply fails and prefill runs fresh.
extern "C" JNIEXPORT jboolean JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeSaveState(JNIEnv * env, jclass /*clazz*/, jlong handle, jstring path) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->ctx) return JNI_FALSE;
    const char * cpath = env->GetStringUTFChars(path, nullptr);
    if (!cpath) return JNI_FALSE;
    std::string file(cpath);
    env->ReleaseStringUTFChars(path, cpath);
    size_t state_size = llama_state_get_size(e->ctx);
    if (state_size == 0 || state_size > 128 * 1024 * 1024) return JNI_FALSE;
    std::vector<uint8_t> buf(state_size);
    size_t written = llama_state_get_data(e->ctx, buf.data(), state_size);
    if (written == 0) return JNI_FALSE;
    FILE * f = fopen(file.c_str(), "wb");
    if (!f) return JNI_FALSE;
    uint32_t token_count = (uint32_t) e->past.size();
    uint64_t state_bytes = (uint64_t) written;
    bool ok = fwrite(&token_count, sizeof(token_count), 1, f) == 1
        && fwrite(&state_bytes, sizeof(state_bytes), 1, f) == 1
        && (token_count == 0 || fwrite(e->past.data(), sizeof(llama_token), token_count, f) == token_count)
        && fwrite(buf.data(), 1, (size_t) state_bytes, f) == (size_t) state_bytes;
    fclose(f);
    if (!ok) {
        remove(file.c_str());
        return JNI_FALSE;
    }
    LOG_I("kv state saved: %u tokens, %llu bytes", token_count, (unsigned long long) state_bytes);
    return JNI_TRUE;
}

extern "C" JNIEXPORT jboolean JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeRestoreState(JNIEnv * env, jclass /*clazz*/, jlong handle, jstring path) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->ctx) return JNI_FALSE;
    const char * cpath = env->GetStringUTFChars(path, nullptr);
    if (!cpath) return JNI_FALSE;
    std::string file(cpath);
    env->ReleaseStringUTFChars(path, cpath);
    FILE * f = fopen(file.c_str(), "rb");
    if (!f) return JNI_FALSE;
    uint32_t token_count = 0;
    uint64_t state_bytes = 0;
    bool ok = fread(&token_count, sizeof(token_count), 1, f) == 1
        && fread(&state_bytes, sizeof(state_bytes), 1, f) == 1
        && state_bytes > 0 && state_bytes <= 128 * 1024 * 1024
        && token_count <= (uint32_t) e->n_ctx;
    std::vector<llama_token> tokens(token_count);
    std::vector<uint8_t> buf;
    if (ok) {
        ok = (token_count == 0 || fread(tokens.data(), sizeof(llama_token), token_count, f) == token_count);
        buf.resize((size_t) state_bytes);
        ok = ok && fread(buf.data(), 1, (size_t) state_bytes, f) == (size_t) state_bytes;
    }
    fclose(f);
    if (!ok) return JNI_FALSE;
    if (llama_state_set_data(e->ctx, buf.data(), (size_t) state_bytes) == 0) return JNI_FALSE;
    e->past.assign(tokens.begin(), tokens.end());
    LOG_I("kv state restored: %u tokens", token_count);
    return JNI_TRUE;
}

extern "C" JNIEXPORT jstring JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeModelInfo(JNIEnv * env, jclass /*clazz*/, jlong handle) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->model) return env->NewStringUTF("");
    char desc[256] = {0};
    llama_model_desc(e->model, desc, sizeof(desc));
    char out[512];
    snprintf(out, sizeof(out), "%s · %.0fM params · n_ctx=%d", desc,
             (double) llama_model_n_params(e->model) / 1e6, e->n_ctx);
    return env->NewStringUTF(out);
}

// Formats a chat with the template stored inside the GGUF. Every model family
// (ChatML, Llama 3, Gemma, MiniCPM, ...) expects different markers; using the
// model's own template is what keeps its answers coherent.
// `messages` is "role\x1fcontent\x1e role\x1fcontent ...".
extern "C" JNIEXPORT jstring JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeChatTemplate(JNIEnv * env, jclass /*clazz*/, jlong handle,
                                                            jstring messages, jboolean add_assistant) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->model) return nullptr;
    const char * tmpl = llama_model_chat_template(e->model, nullptr);
    if (!tmpl || !*tmpl) return nullptr;

    const char * raw = env->GetStringUTFChars(messages, nullptr);
    if (!raw) return nullptr;
    std::string data(raw);
    env->ReleaseStringUTFChars(messages, raw);

    // std::deque keeps the strings in place while the chat entries point at them.
    std::deque<std::string> storage;
    std::vector<llama_chat_message> chat;
    size_t start = 0;
    while (start < data.size()) {
        size_t end = data.find('\x1e', start);
        if (end == std::string::npos) end = data.size();
        std::string item = data.substr(start, end - start);
        size_t sep = item.find('\x1f');
        if (sep != std::string::npos) {
            storage.push_back(item.substr(0, sep));
            storage.push_back(item.substr(sep + 1));
            chat.push_back({storage[storage.size() - 2].c_str(), storage[storage.size() - 1].c_str()});
        }
        start = end + 1;
    }
    if (chat.empty()) return nullptr;

    int32_t needed = llama_chat_apply_template(tmpl, chat.data(), chat.size(), add_assistant != 0, nullptr, 0);
    if (needed <= 0) return nullptr;
    std::vector<char> buf((size_t) needed + 1, 0);
    int32_t written = llama_chat_apply_template(tmpl, chat.data(), chat.size(), add_assistant != 0,
                                               buf.data(), (int32_t) buf.size());
    if (written <= 0) return nullptr;
    return utf8_to_jstring(env, buf.data(), (size_t) written);
}

extern "C" JNIEXPORT jboolean JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeLoadVisionProjector(JNIEnv * env, jclass /*clazz*/, jlong handle, jstring mmproj) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->model) return JNI_FALSE;
    const char * cpath = env->GetStringUTFChars(mmproj, nullptr);
    if (!cpath) return JNI_FALSE;
    std::string file(cpath);
    env->ReleaseStringUTFChars(mmproj, cpath);
    if (e->vision && e->vision_path == file) return JNI_TRUE;
    if (e->vision) {
        mtmd_free(e->vision);
        e->vision = nullptr;
        e->vision_path.clear();
    }
    mtmd_context_params params = mtmd_context_params_default();
    params.use_gpu = false;
    params.print_timings = false;
    mtmd_context * mctx = mtmd_init_from_file(file.c_str(), e->model, params);
    if (!mctx) {
        LOG_E("vision projector load failed: %s", file.c_str());
        return JNI_FALSE;
    }
    e->vision = mctx;
    e->vision_path = file;
    LOG_I("vision projector loaded: %s (vision=%d audio=%d mrope=%d)", file.c_str(),
          (int) mtmd_support_vision(mctx), (int) mtmd_support_audio(mctx), (int) mtmd_decode_use_mrope(mctx));
    return JNI_TRUE;
}

extern "C" JNIEXPORT void JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeUnloadVisionProjector(JNIEnv * /*env*/, jclass /*clazz*/, jlong handle) {
    auto * e = (Engine *) (intptr_t) handle;
    if (e && e->vision) {
        mtmd_free(e->vision);
        e->vision = nullptr;
        e->vision_path.clear();
    }
}

extern "C" JNIEXPORT jboolean JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeHasVision(JNIEnv * /*env*/, jclass /*clazz*/, jlong handle) {
    auto * e = (Engine *) (intptr_t) handle;
    return (e && e->vision && mtmd_support_vision(e->vision)) ? JNI_TRUE : JNI_FALSE;
}

// Multimodal generation: prompt contains the "%image%" marker (replaced
// here with mtmd's own marker), image arrives as JPEG/PNG bytes. Vision
// turns always prefill fresh (image embeddings are not part of the text
// prefix-reuse model), and the KV snapshot is left untouched by Java.
extern "C" JNIEXPORT jstring JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeGenerateVision(JNIEnv * env, jclass /*clazz*/, jlong handle,
                                                              jstring prompt, jbyteArray image_bytes, jint max_tokens,
                                                              jfloat temperature, jfloat top_p, jint top_k,
                                                              jfloat repeat_penalty, jint seed, jobject sink,
                                                              jobject progress) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->ctx || !e->vocab || !e->vision || !prompt || !image_bytes) return env->NewStringUTF("");
    const char * cprompt = env->GetStringUTFChars(prompt, nullptr);
    if (!cprompt) return env->NewStringUTF("");
    std::string templ(cprompt);
    env->ReleaseStringUTFChars(prompt, cprompt);
    const char * marker = mtmd_default_marker();
    if (marker && *marker) {
        std::string marked;
        size_t at = 0;
        while (true) {
            size_t hit = templ.find("%image%", at);
            if (hit == std::string::npos) { marked.append(templ.substr(at)); break; }
            marked.append(templ.substr(at, hit - at));
            marked.append(marker);
            at = hit + 7;
        }
        templ = marked;
    }
    jsize img_len = env->GetArrayLength(image_bytes);
    if (img_len <= 0) return env->NewStringUTF("");
    std::vector<unsigned char> img((size_t) img_len);
    env->GetByteArrayRegion(image_bytes, 0, img_len, reinterpret_cast<jbyte *>(img.data()));

    e->stop.store(false);
    g_sink_pending.clear();
    std::string out;
    out.reserve(4096);

    auto wrapper = mtmd_helper_bitmap_init_from_buf(e->vision, img.data(), img.size(), false, mtmd_helper_init_opt_default());
    if (!wrapper.bitmap) {
        LOG_E("vision: could not decode image bytes");
        return env->NewStringUTF("");
    }
    mtmd_input_text input{templ.c_str(), templ.size(), true, true};
    const mtmd_bitmap * bitmaps[1] = {wrapper.bitmap};
    mtmd_input_chunks * chunks = mtmd_input_chunks_init();
    int32_t rc = mtmd_tokenize(e->vision, chunks, &input, bitmaps, 1);
    if (rc != 0) {
        LOG_E("vision: mtmd_tokenize failed: %d", rc);
        mtmd_input_chunks_free(chunks);
        mtmd_bitmap_free(wrapper.bitmap);
        return env->NewStringUTF("");
    }

    llama_memory_t mem = llama_get_memory(e->ctx);
    llama_memory_clear(mem, true);
    e->past.clear();

    llama_pos n_past = 0;
    size_t n_chunks = mtmd_input_chunks_size(chunks);
    size_t tokens_total = mtmd_helper_get_n_tokens(chunks);
    size_t tokens_done = 0;
    for (size_t i = 0; i < n_chunks && !e->stop.load(); i++) {
        const mtmd_input_chunk * chunk = mtmd_input_chunks_get(chunks, i);
        if (mtmd_input_chunk_get_type(chunk) == MTMD_INPUT_CHUNK_TYPE_TEXT) {
            rc = mtmd_helper_eval_chunk_single(e->vision, e->ctx, chunk, n_past, 0, e->n_batch, i == n_chunks - 1, &n_past);
        } else {
            rc = mtmd_encode_chunk(e->vision, chunk);
            if (rc == 0) {
                float * embd = mtmd_get_output_embd(e->vision);
                rc = mtmd_helper_decode_image_chunk(e->vision, e->ctx, chunk, embd, n_past, 0, e->n_batch, &n_past, nullptr, nullptr);
            }
        }
        if (rc != 0) {
            LOG_E("vision: chunk eval failed: %zu rc=%d", i, rc);
            break;
        }
        tokens_done += mtmd_input_chunk_get_n_tokens(chunk);
        call_progress(env, progress, (int) tokens_done, (int) tokens_total);
    }
    mtmd_input_chunks_free(chunks);
    mtmd_bitmap_free(wrapper.bitmap);
    if (e->stop.load()) return env->NewStringUTF(out.c_str());

    llama_sampler_chain_params sparams = llama_sampler_chain_default_params();
    sparams.no_perf = true;
    llama_sampler * smpl = llama_sampler_chain_init(sparams);
    llama_sampler_chain_add(smpl, llama_sampler_init_penalties(
        llama_vocab_n_tokens(e->vocab), 64, repeat_penalty, 0.0f, 0.0f));
    if (temperature <= 0.0f) {
        llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
    } else {
        llama_sampler_chain_add(smpl, llama_sampler_init_top_k(top_k));
        llama_sampler_chain_add(smpl, llama_sampler_init_top_p(top_p, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperature));
        llama_sampler_chain_add(smpl, llama_sampler_init_dist((uint32_t) seed));
    }

    char piece[512];
    for (int i = 0; i < (int) max_tokens; i++) {
        if (e->stop.load()) break;
        llama_token id = llama_sampler_sample(smpl, e->ctx, -1);
        if (id == LLAMA_TOKEN_NULL) break;
        if (llama_vocab_is_eog(e->vocab, id)) break;
        int n = llama_token_to_piece(e->vocab, id, piece, (int32_t) sizeof(piece), 0, false);
        if (n < 0) {
            std::string big((size_t) (-n), '\0');
            int n2 = llama_token_to_piece(e->vocab, id, &big[0], (int32_t) big.size(), 0, false);
            if (n2 > 0) {
                out.append(big.data(), (size_t) n2);
                call_sink(env, sink, big.data(), n2);
            }
        } else if (n > 0) {
            out.append(piece, (size_t) n);
            call_sink(env, sink, piece, n);
        }
        if (!decode_chunk(e, &id, 1)) break;
    }

    llama_sampler_free(smpl);
    flush_sink(env, sink);
    LOG_I("vision generated %zu bytes", out.size());
    return utf8_to_jstring(env, out.data(), out.size());
}

extern "C" JNIEXPORT jstring JNICALL
Java_ai_tanzir_mrrobot_LlamaNativePlugin_nativeGenerate(JNIEnv * env, jclass /*clazz*/, jlong handle,
                                                        jstring prompt, jint max_tokens,
                                                        jfloat temperature, jfloat top_p, jint top_k,
                                                        jfloat repeat_penalty, jint seed, jobject sink,
                                                        jobject progress) {
    auto * e = (Engine *) (intptr_t) handle;
    if (!e || !e->ctx || !e->vocab) return env->NewStringUTF("");

    const char * cprompt = env->GetStringUTFChars(prompt, nullptr);
    if (!cprompt) return env->NewStringUTF("");
    std::string text(cprompt);
    env->ReleaseStringUTFChars(prompt, cprompt);

    e->stop.store(false);
    g_sink_pending.clear();
    std::string out;
    out.reserve(4096);

    std::vector<llama_token> tokens = tokenize(e->vocab, text, true);
    if (tokens.empty()) {
        LOG_E("empty prompt after tokenisation");
        return env->NewStringUTF("");
    }

    llama_memory_t mem = llama_get_memory(e->ctx);

    // Leave room for the answer; drop the oldest turns when the prompt alone
    // would overflow the context window. Truncation shifts every position,
    // so it invalidates KV-prefix reuse (reset both).
    int room = e->n_ctx - (int) max_tokens - 8;
    if (room < 64) room = 64;
    if ((int) tokens.size() > room) {
        tokens.erase(tokens.begin(), tokens.begin() + ((int) tokens.size() - room));
        e->past.clear();
        llama_memory_clear(mem, true);
    }

    // Reuse the KV prefix from the previous turn when the prompt starts the
    // same way (the normal case: history only grows). Follow-ups then
    // prefill just the new tokens instead of the whole conversation — the
    // single biggest responsiveness win on a phone. Only identical tokens
    // at identical positions are kept; everything after the first
    // divergence is trimmed from KV and re-decoded.
    size_t common = 0;
    while (common < e->past.size() && common < tokens.size() && e->past[common] == tokens[common]) common++;
    if (common == 0) {
        llama_memory_clear(mem, true);
        e->past.clear();
    } else if (common < e->past.size()) {
        if (llama_memory_seq_rm(mem, 0, (llama_pos) common, -1)) {
            e->past.resize(common);
        } else {
            LOG_E("kv trim failed; falling back to full prefill");
            llama_memory_clear(mem, true);
            e->past.clear();
            common = 0;
        }
    }
    if (common > 0) LOG_I("kv prefix reused: %zu/%zu tokens", common, tokens.size());

    // Feed the remaining prompt in <=128-token chunks (not the full batch):
    // each chunk then reports progress, so a cold 4-5 GB model whose first
    // chunk takes a while still shows movement instead of looking frozen
    // (and tripping the JS stall watchdog).
    const size_t prefill_step = e->n_batch < 128 ? (size_t) e->n_batch : 128;
    for (size_t i = common; i < tokens.size(); i += prefill_step) {
        if (e->stop.load()) break;
        int n = (int) (tokens.size() - i);
        if (n > (int) prefill_step) n = (int) prefill_step;
        if (!decode_chunk(e, tokens.data() + i, n)) {
            LOG_E("prompt decode failed at %zu", i);
            return env->NewStringUTF(out.c_str());
        }
        for (int k = 0; k < n; k++) e->past.push_back(tokens[i + k]);
        LOG_I("prefill %zu/%zu tokens", i + n, tokens.size());
        // Report progress often enough that the UI never looks frozen, but not
        // so often that the JNI call itself slows the prefill down.
        call_progress(env, progress, (int) (i + n), (int) tokens.size());
    }
    call_progress(env, progress, (int) tokens.size(), (int) tokens.size());

    llama_sampler_chain_params sparams = llama_sampler_chain_default_params();
    sparams.no_perf = true;
    llama_sampler * smpl = llama_sampler_chain_init(sparams);
    llama_sampler_chain_add(smpl, llama_sampler_init_penalties(
        llama_vocab_n_tokens(e->vocab), 64, repeat_penalty, 0.0f, 0.0f));
    if (temperature <= 0.0f) {
        llama_sampler_chain_add(smpl, llama_sampler_init_greedy());
    } else {
        llama_sampler_chain_add(smpl, llama_sampler_init_top_k(top_k));
        llama_sampler_chain_add(smpl, llama_sampler_init_top_p(top_p, 1));
        llama_sampler_chain_add(smpl, llama_sampler_init_temp(temperature));
        llama_sampler_chain_add(smpl, llama_sampler_init_dist((uint32_t) seed));
    }

    char piece[512];
    for (int i = 0; i < (int) max_tokens; i++) {
        if (e->stop.load()) break;
        llama_token id = llama_sampler_sample(smpl, e->ctx, -1);
        if (id == LLAMA_TOKEN_NULL) break;
        if (llama_vocab_is_eog(e->vocab, id)) break;

        int n = llama_token_to_piece(e->vocab, id, piece, (int32_t) sizeof(piece), 0, false);
        if (n < 0) {
            // Buffer too small: the return value is the required size.
            std::string big((size_t) (-n), '\0');
            int n2 = llama_token_to_piece(e->vocab, id, &big[0], (int32_t) big.size(), 0, false);
            if (n2 > 0) {
                out.append(big.data(), (size_t) n2);
                call_sink(env, sink, big.data(), n2);
            }
        } else if (n > 0) {
            out.append(piece, (size_t) n);
            call_sink(env, sink, piece, n);
        }

        if (!decode_chunk(e, &id, 1)) break;
        e->past.push_back(id);
    }

    llama_sampler_free(smpl);
    flush_sink(env, sink);
    LOG_I("generated %zu bytes", out.size());
    return utf8_to_jstring(env, out.data(), out.size());
}

extern "C" JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM * /*vm*/, void * /*reserved*/) {
    return JNI_VERSION_1_6;
}
