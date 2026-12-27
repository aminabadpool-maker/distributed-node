#include <assert.h>
#include <stdio.h>
#include "emscripten/emscripten.h"
#include "worker.c"

int main(void) {
    int a = process_micro_task(1, 10);
    int b = process_micro_task(1, 10);
    int c = process_micro_task(2, 10);

    assert(a == b);
    assert(a == 479604);
    assert(a != c);

    printf("native worker test passed: task1=%d task2=%d\n", a, c);
    return 0;
}
