CC ?= gcc
CFLAGS ?= -O3 -Wall -Wextra -Werror
EMCC ?= emcc

WASM_OUT := web/worker.wasm
NATIVE_TEST := tests/test_worker_native

.PHONY: all wasm native-test clean

all: wasm

wasm:
	$(EMCC) src/worker.c -O3 -s WASM=1 -s "EXPORTED_FUNCTIONS=['_process_micro_task']" --no-entry -o $(WASM_OUT)

native-test:
	$(CC) $(CFLAGS) -Itests -Isrc tests/test_worker.c -o $(NATIVE_TEST)
	./$(NATIVE_TEST)

clean:
	rm -f $(WASM_OUT) $(NATIVE_TEST)
