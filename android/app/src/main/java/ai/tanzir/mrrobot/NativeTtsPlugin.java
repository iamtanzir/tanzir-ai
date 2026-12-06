package ai.tanzir.mrrobot;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.util.ArrayDeque;
import java.util.Locale;
import java.util.Set;

/**
 * Native Android text-to-speech for the APK.
 *
 * The Android WebView does not expose window.speechSynthesis, so the voice
 * controls in Settings had nothing to talk to inside the app. This plugin drives
 * the device TTS engine instead (Google Speech Services etc.). Text arrives as
 * ready-made chunks: each chunk keeps its own language and optional voice, is
 * spoken one at a time, and the queue reports back to JavaScript when done.
 */
@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private static final class Part {
        final String text;
        final String lang;
        final String voice;

        Part(String text, String lang, String voice) {
            this.text = text;
            this.lang = lang;
            this.voice = voice;
        }
    }

    private TextToSpeech tts;
    private volatile boolean ready = false;
    private volatile int initStatus = -1;

    private final ArrayDeque<Part> queue = new ArrayDeque<>();
    private final Object lock = new Object();
    private volatile String currentId = null;
    private volatile float rate = 1f;
    private volatile float pitch = 1f;
    private int utteranceSeq = 0;
    private volatile PluginCall pendingSpeak = null;

    @Override
    public void load() {
        tts = new TextToSpeech(getContext(), this);
    }

    @Override
    public void onInit(int status) {
        initStatus = status;
        ready = status == TextToSpeech.SUCCESS;
        if (ready && tts != null) {
            try {
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override
                    public void onStart(String utteranceId) {
                        try {
                            JSObject ev = new JSObject();
                            ev.put("id", utteranceId);
                            notifyListeners("ttsStart", ev);
                        } catch (Exception ignored) {
                        }
                    }

                    @Override
                    public void onDone(String utteranceId) {
                        finished(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId) {
                        finished(utteranceId);
                    }

                    @Override
                    public void onError(String utteranceId, int errorCode) {
                        finished(utteranceId);
                    }

                    @Override
                    public void onStop(String utteranceId, boolean interrupted) {
                        // stop()/flush() clears the queue from the caller side; the
                        // "done" event must not fire for a deliberately stopped run.
                    }
                });
            } catch (Exception ignored) {
            }
        }
        // A speak() that arrived before the engine finished initialising waits
        // here instead of failing the user's first tap.
        PluginCall pending = pendingSpeak;
        pendingSpeak = null;
        if (pending != null) {
            if (ready) speakCall(pending);
            else pending.reject("Text-to-speech is not available on this device");
        }
    }

    // ---- internals --------------------------------------------------------

    private static float clamp(float value, float min, float max) {
        if (Float.isNaN(value)) return 1f;
        return Math.min(max, Math.max(min, value));
    }

    private static Locale localeFor(String lang) {
        String tag = String.valueOf(lang == null ? "" : lang).trim();
        if (tag.isEmpty()) return null;
        try {
            Locale locale = Locale.forLanguageTag(tag.replace('_', '-'));
            return locale.getLanguage().isEmpty() ? null : locale;
        } catch (Exception e) {
            return null;
        }
    }

    private Voice findVoice(String name) {
        if (name == null || name.isEmpty() || tts == null) return null;
        try {
            Set<Voice> voices = tts.getVoices();
            if (voices == null) return null;
            for (Voice v : voices) {
                if (name.equals(v.getName())) return v;
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    /** Speaks the next chunk. Must be called while holding {@link #lock}. */
    private void startNextLocked() {
        Part part = queue.pollFirst();
        if (part == null || tts == null) return;
        Locale locale = localeFor(part.lang);
        if (locale != null) {
            try {
                tts.setLanguage(locale);
            } catch (Exception ignored) {
            }
        }
        Voice voice = findVoice(part.voice);
        if (voice != null) {
            try {
                tts.setVoice(voice);
            } catch (Exception ignored) {
            }
        }
        try {
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
        } catch (Exception ignored) {
        }
        String id = "mrrobot-tts-" + (++utteranceSeq);
        currentId = id;
        Bundle params = new Bundle();
        params.putString(TextToSpeech.Engine.KEY_PARAM_UTTERANCE_ID, id);
        int result;
        try {
            result = tts.speak(part.text, TextToSpeech.QUEUE_FLUSH, params, id);
        } catch (Exception e) {
            result = TextToSpeech.ERROR;
        }
        if (result == TextToSpeech.ERROR) finished(id);
    }

    private void finished(String utteranceId) {
        boolean done = false;
        synchronized (lock) {
            if (currentId == null || !currentId.equals(utteranceId)) return;
            currentId = null;
            if (!queue.isEmpty()) {
                startNextLocked();
            } else {
                done = true;
            }
        }
        if (done) {
            try {
                JSObject ev = new JSObject();
                ev.put("done", true);
                notifyListeners("ttsDone", ev);
            } catch (Exception ignored) {
            }
        }
    }

    // ---- plugin API -------------------------------------------------------

    @PluginMethod
    public void info(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ready", ready);
        ret.put("available", ready);
        ret.put("status", initStatus);
        ret.put("engine", tts != null && tts.getDefaultEngine() != null ? tts.getDefaultEngine() : "");
        JSArray voices = new JSArray();
        if (ready && tts != null) {
            try {
                Set<Voice> all = tts.getVoices();
                if (all != null) {
                    for (Voice v : all) {
                        JSObject o = new JSObject();
                        o.put("name", v.getName());
                        o.put("lang", v.getLocale().toLanguageTag());
                        o.put("networkRequired", v.isNetworkConnectionRequired());
                        o.put("quality", v.getQuality());
                        voices.put(o);
                    }
                }
            } catch (Exception ignored) {
            }
        }
        ret.put("voices", voices);
        call.resolve(ret);
    }

    @PluginMethod
    public void speak(PluginCall call) {
        if (!ready || tts == null) {
            if (initStatus == TextToSpeech.ERROR) {
                call.reject("Text-to-speech is not available on this device");
            } else {
                // The engine is still initialising: onInit() will run this call.
                pendingSpeak = call;
            }
            return;
        }
        speakCall(call);
    }

    private void speakCall(PluginCall call) {
        rate = clamp(call.getFloat("rate", 1f), 0.5f, 1.5f);
        pitch = clamp(call.getFloat("pitch", 1f), 0.5f, 1.5f);

        ArrayDeque<Part> parts = new ArrayDeque<>();
        JSArray arr = call.getArray("parts");
        if (arr != null) {
            try {
                for (int i = 0; i < arr.length(); i++) {
                    org.json.JSONObject o = arr.getJSONObject(i);
                    String text = o.optString("text", "").trim();
                    if (text.isEmpty()) continue;
                    parts.add(new Part(text, o.optString("lang", ""), o.optString("voice", "")));
                }
            } catch (Exception e) {
                call.reject("Invalid voice parts: " + e.getMessage());
                return;
            }
        } else {
            String text = call.getString("text", "");
            if (text == null || text.trim().isEmpty()) {
                call.reject("Nothing to speak");
                return;
            }
            parts.add(new Part(text.trim(), call.getString("lang", ""), call.getString("voice", "")));
        }
        if (parts.isEmpty()) {
            call.reject("Nothing to speak");
            return;
        }
        synchronized (lock) {
            queue.clear();
            queue.addAll(parts);
            currentId = null;
            try {
                tts.stop();
            } catch (Exception ignored) {
            }
            startNextLocked();
        }
        JSObject ret = new JSObject();
        ret.put("queued", parts.size());
        call.resolve(ret);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        synchronized (lock) {
            queue.clear();
            currentId = null;
            try {
                if (tts != null) tts.stop();
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    @PluginMethod
    public void isSpeaking(PluginCall call) {
        JSObject ret = new JSObject();
        boolean speaking = false;
        try {
            speaking = tts != null && tts.isSpeaking();
        } catch (Exception ignored) {
        }
        ret.put("speaking", speaking);
        call.resolve(ret);
    }
}
