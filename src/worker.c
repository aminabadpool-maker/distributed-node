#include <limits.h>
#include <stdint.h>
#include <emscripten/emscripten.h>

#define MAX_SYNTHETIC_CHUNKS 100000

EMSCRIPTEN_KEEPALIVE
int process_micro_task(int id, int c) {
    if (id < INT32_MIN || id > INT32_MAX) return 0;
    if (c <= 0 || c > MAX_SYNTHETIC_CHUNKS) return 0;

    int64_t result = 0;
    int64_t iterations = (int64_t)c * 1000;
    for (int64_t i = 0; i < iterations; ++i) {
        result += ((i % 97) * (id % 97)) % 97;
    }

    if (result > INT_MAX) return INT_MAX;
    if (result < INT_MIN) return INT_MIN;
    return (int)result;
}