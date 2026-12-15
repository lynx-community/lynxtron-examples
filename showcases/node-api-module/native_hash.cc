#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <string>
#include <string_view>
#include <vector>

#if defined(_WIN32)
#include <process.h>
#else
#include <unistd.h>
#endif

#define USE_WEAK_SUFFIX_NAPI
#include <lynx/registration.h>

namespace {

constexpr std::array<uint32_t, 64> kSha256K = {
    0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u,
    0x923f82a4u, 0xab1c5ed5u, 0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u,
    0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u, 0xe49b69c1u, 0xefbe4786u,
    0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
    0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u,
    0x06ca6351u, 0x14292967u, 0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u,
    0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u, 0xa2bfe8a1u, 0xa81a664bu,
    0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
    0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au,
    0x5b9cca4fu, 0x682e6ff3u, 0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u,
    0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u,
};

inline uint32_t Rotr(uint32_t x, uint32_t n) { return (x >> n) | (x << (32u - n)); }

std::string Sha256Hex(std::string_view input) {
  std::array<uint32_t, 8> state = {
      0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au,
      0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u,
  };

  const uint64_t bit_len = static_cast<uint64_t>(input.size()) * 8u;
  const size_t padded_len = ((input.size() + 9u + 63u) / 64u) * 64u;
  std::vector<uint8_t> buf(padded_len, 0u);
  if (!input.empty()) {
    std::memcpy(buf.data(), input.data(), input.size());
  }
  buf[input.size()] = 0x80u;
  for (int i = 0; i < 8; ++i) {
    buf[padded_len - 1u - static_cast<size_t>(i)] =
        static_cast<uint8_t>((bit_len >> (i * 8)) & 0xffu);
  }

  for (size_t offset = 0; offset < padded_len; offset += 64u) {
    uint32_t w[64];
    for (int i = 0; i < 16; ++i) {
      const size_t j = offset + static_cast<size_t>(i) * 4u;
      w[i] = (static_cast<uint32_t>(buf[j]) << 24u) |
             (static_cast<uint32_t>(buf[j + 1u]) << 16u) |
             (static_cast<uint32_t>(buf[j + 2u]) << 8u) |
             static_cast<uint32_t>(buf[j + 3u]);
    }
    for (int i = 16; i < 64; ++i) {
      const uint32_t s0 = Rotr(w[i - 15], 7) ^ Rotr(w[i - 15], 18) ^ (w[i - 15] >> 3);
      const uint32_t s1 = Rotr(w[i - 2], 17) ^ Rotr(w[i - 2], 19) ^ (w[i - 2] >> 10);
      w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }

    uint32_t a = state[0], b = state[1], c = state[2], d = state[3];
    uint32_t e = state[4], f = state[5], g = state[6], h = state[7];
    for (int i = 0; i < 64; ++i) {
      const uint32_t s1 = Rotr(e, 6) ^ Rotr(e, 11) ^ Rotr(e, 25);
      const uint32_t ch = (e & f) ^ ((~e) & g);
      const uint32_t temp1 = h + s1 + ch + kSha256K[static_cast<size_t>(i)] + w[i];
      const uint32_t s0 = Rotr(a, 2) ^ Rotr(a, 13) ^ Rotr(a, 22);
      const uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
      const uint32_t temp2 = s0 + maj;
      h = g; g = f; f = e; e = d + temp1;
      d = c; c = b; b = a; a = temp1 + temp2;
    }
    state[0] += a; state[1] += b; state[2] += c; state[3] += d;
    state[4] += e; state[5] += f; state[6] += g; state[7] += h;
  }

  char hex[65];
  for (size_t i = 0; i < 8; ++i) {
    std::snprintf(hex + i * 8, 9, "%08x", state[i]);
  }
  return std::string(hex, 64);
}

std::string Crc32Hex(std::string_view input) {
  uint32_t crc = 0xffffffffu;
  for (unsigned char byte : input) {
    crc ^= byte;
    for (int bit = 0; bit < 8; ++bit) {
      crc = (crc >> 1u) ^ (0xedb88320u & (0u - (crc & 1u)));
    }
  }
  char hex[9];
  std::snprintf(hex, sizeof(hex), "%08x", ~crc);
  return std::string(hex, 8);
}

uint32_t CountUtf8Codepoints(std::string_view input) {
  uint32_t count = 0;
  for (unsigned char byte : input) {
    if ((byte & 0xc0u) != 0x80u) ++count;
  }
  return count;
}

void SetString(napi_env env, napi_value obj, const char* key, std::string_view value) {
  napi_value js_val = nullptr;
  napi_create_string_utf8(env, value.data(), value.size(), &js_val);
  napi_set_named_property(env, obj, key, js_val);
}

void SetUint32(napi_env env, napi_value obj, const char* key, uint32_t value) {
  napi_value js_val = nullptr;
  napi_create_uint32(env, value, &js_val);
  napi_set_named_property(env, obj, key, js_val);
}

void SetDouble(napi_env env, napi_value obj, const char* key, double value) {
  napi_value js_val = nullptr;
  napi_create_double(env, value, &js_val);
  napi_set_named_property(env, obj, key, js_val);
}

napi_value Digest(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2] = {nullptr, nullptr};
  napi_get_cb_info(env, info, &argc, argv, nullptr, nullptr);

  napi_valuetype arg_type = napi_undefined;
  if (argc < 1 || napi_typeof(env, argv[0], &arg_type) != napi_ok || arg_type != napi_string) {
    napi_throw_type_error(env, nullptr, "Expected a UTF-8 string as the first argument");
    return nullptr;
  }

  size_t byte_len = 0;
  napi_get_value_string_utf8(env, argv[0], nullptr, 0, &byte_len);
  std::string input(byte_len, '\0');
  size_t copied = 0;
  napi_get_value_string_utf8(env, argv[0], input.data(), byte_len + 1, &copied);
  input.resize(copied);

  uint32_t rounds = 1;
  if (argc >= 2) {
    napi_valuetype rounds_type = napi_undefined;
    if (napi_typeof(env, argv[1], &rounds_type) == napi_ok && rounds_type == napi_number) {
      napi_get_value_uint32(env, argv[1], &rounds);
    }
  }
  rounds = std::clamp<uint32_t>(rounds, 1u, 10000u);

  const auto start = std::chrono::steady_clock::now();
  std::string sha256;
  std::string crc32;
  for (uint32_t i = 0; i < rounds; ++i) {
    sha256 = Sha256Hex(input);
    crc32 = Crc32Hex(input);
  }
  const auto elapsed_us = std::chrono::duration<double, std::micro>(
                              std::chrono::steady_clock::now() - start)
                              .count();

  napi_value result = nullptr;
  napi_create_object(env, &result);
  SetString(env, result, "sha256", sha256);
  SetString(env, result, "crc32", crc32);
  SetUint32(env, result, "bytes", static_cast<uint32_t>(input.size()));
  SetUint32(env, result, "codepoints", CountUtf8Codepoints(input));
  SetUint32(env, result, "rounds", rounds);
  SetDouble(env, result, "elapsedUs", elapsed_us);
  return result;
}

napi_value RuntimeInfo(napi_env env, napi_callback_info) {
  uint32_t napi_version = 0;
  napi_get_version(env, &napi_version);

#if defined(_WIN32)
  constexpr const char* kPlatform = "win32";
  const uint32_t pid = static_cast<uint32_t>(_getpid());
#elif defined(__APPLE__)
  constexpr const char* kPlatform = "darwin";
  const uint32_t pid = static_cast<uint32_t>(getpid());
#else
  constexpr const char* kPlatform = "linux";
  const uint32_t pid = static_cast<uint32_t>(getpid());
#endif

#if defined(__aarch64__) || defined(_M_ARM64)
  constexpr const char* kArch = "arm64";
#elif defined(__x86_64__) || defined(_M_X64)
  constexpr const char* kArch = "x64";
#else
  constexpr const char* kArch = "unknown";
#endif

  napi_value result = nullptr;
  napi_create_object(env, &result);
  SetString(env, result, "module", "NativeHash");
  SetString(env, result, "abi", "Weak Node-API");
  SetUint32(env, result, "napiVersion", napi_version);
  SetString(env, result, "platform", kPlatform);
  SetString(env, result, "arch", kArch);
  SetUint32(env, result, "pid", pid);
  return result;
}

napi_value CreateModule(napi_env env, napi_value exports, const char*, void*) {
  napi_value digest_fn = nullptr;
  napi_create_function(env, "digest", NAPI_AUTO_LENGTH, Digest, nullptr, &digest_fn);
  napi_set_named_property(env, exports, "digest", digest_fn);

  napi_value info_fn = nullptr;
  napi_create_function(env, "runtimeInfo", NAPI_AUTO_LENGTH, RuntimeInfo, nullptr, &info_fn);
  napi_set_named_property(env, exports, "runtimeInfo", info_fn);

  return exports;
}

}  // namespace

LYNX_REGISTER_NATIVE_MODULE("NativeHash", CreateModule, nullptr)
NAPI_MODULE_INIT() { return exports; }
