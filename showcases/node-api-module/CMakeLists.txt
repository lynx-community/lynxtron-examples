cmake_minimum_required(VERSION 3.20)
project(native_hash LANGUAGES CXX)

add_library(native_hash MODULE native_hash.cc)
target_compile_features(native_hash PRIVATE cxx_std_17)
target_compile_definitions(native_hash PRIVATE UNICODE _UNICODE NOMINMAX BUILDING_NODE_EXTENSION)
target_include_directories(native_hash PRIVATE "${LYNX_HEADERS}/include")
include("${LYNX_HEADERS}/cmake/lynx-library-headers.cmake")
lynx_link_lynxtron_runtime(native_hash)
set_target_properties(native_hash PROPERTIES PREFIX "" SUFFIX ".node"
  LIBRARY_OUTPUT_DIRECTORY_RELEASE "${CMAKE_CURRENT_SOURCE_DIR}/build"
  RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_CURRENT_SOURCE_DIR}/build")
