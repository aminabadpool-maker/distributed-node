#include <assert.h>
#include <limits.h>
#include <stdio.h>
#include "emscripten/emscripten.h"
#include "worker.c"

int main(void) {
    /* Baseline determinism & regression */
    int a = process_micro_task(1, 10);
    int b = process_micro_task(1, 10);
    int c = process_micro_task(2, 10);

    assert(a == b);
    assert(a == 479604);
    assert(a != c);

    /* Zero chunks edge cases */
    int z0 = process_micro_task(0, 0);
    int z0_repeat = process_micro_task(0, 0);
    int z1 = process_micro_task(1, 0);
    int z_neg = process_micro_task(-1, 0);

    assert(z0 == z0_repeat);
    assert(z1 == process_micro_task(1, 0));
    assert(z_neg == process_micro_task(-1, 0));

    /* Negative task_id edge cases */
    int n1 = process_micro_task(-1, 10);
    int n1_repeat = process_micro_task(-1, 10);
    int n2 = process_micro_task(-2, 10);
    int n_min = process_micro_task(INT_MIN, 1);

    assert(n1 == n1_repeat);
    assert(n1 != n2);
    assert(n1 != a);
    assert(n_min == process_micro_task(INT_MIN, 1));

    /* Negative chunks edge cases (current kernel behavior is deterministic) */
    int c_neg1_t1 = process_micro_task(1, -1);
    int c_neg1_t1_rep = process_micro_task(1, -1);
    int c_neg10_t1 = process_micro_task(1, -10);
    int c_min_chunks = process_micro_task(1, INT_MIN);

    assert(c_neg1_t1 == c_neg1_t1_rep);
    assert(c_neg1_t1 != a);
    assert(c_neg10_t1 == process_micro_task(1, -10));
    assert(c_min_chunks == process_micro_task(1, INT_MIN));

    printf(
        "native worker test passed: task1=%d task2=%d z0=%d n1=%d n2=%d c_neg1=%d\n",
        a, c, z0, n1, n2, c_neg1_t1
    );
    return 0;
}
