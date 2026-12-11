# Native on-device LLM runtime for Mr.Robot by Tanzir.
#
# llama.cpp is compiled straight into the app as a shared library, so the
# Android build can run GGUF models with no server, no WebGPU and no internet
# after the model file is on the device.
#
# The llama.cpp sources are NOT committed (they are ~200 MB). Run
# `node scripts/fetch-llama-cpp.mjs` (or `npm run native:fetch`) once before
# building; the folder is gitignored.
cmake_minimum_required(VERSION 3.18)
project(mrrobot_llama C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Keep the embedded build as small as possible: the app only needs the library
# plus the tokenizer/detokenizer.
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TOOLS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_APP OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_CURL OFF CACHE BOOL "" FORCE)
set(LLAMA_OPENSSL OFF CACHE BOOL "" FORCE)
set(LLAMA_SUBPROCESS OFF CACHE BOOL "" FORCE)
set(LLAMA_ALL_WARNINGS OFF CACHE BOOL "" FORCE)
set(LLAMA_FATAL_WARNINGS OFF CACHE BOOL "" FORCE)
# Standalone mtmd library (multimodal: vision projector) without the full
# tools tree — linked into libmrrobot_llama below.
set(LLAMA_BUILD_MTMD ON CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)
set(GGML_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(GGML_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)

set(LLAMA_CPP_DIR "${CMAKE_CURRENT_SOURCE_DIR}/third_party/llama.cpp")
if(NOT EXISTS "${LLAMA_CPP_DIR}/CMakeLists.txt")
    message(FATAL_ERROR
        "llama.cpp sources are missing. Run `node scripts/fetch-llama-cpp.mjs` first.")
endif()

add_subdirectory(${LLAMA_CPP_DIR} ${CMAKE_CURRENT_BINARY_DIR}/llama.cpp EXCLUDE_FROM_ALL)

find_library(log-lib log)

add_library(mrrobot_llama SHARED llama_jni.cpp)
target_compile_options(mrrobot_llama PRIVATE -O3 -ffast-math)
target_link_libraries(mrrobot_llama PRIVATE llama mtmd ${log-lib} android)
