CC ?= gcc
CFLAGS ?= -O3 -Wall -Wextra -Werror
EMCC ?= emcc

BUILD_DIR := build
WASM_OUT := web/worker.wasm
NATIVE_TEST := $(BUILD_DIR)/test_worker_native

.PHONY: all wasm native-test clean

all: wasm

wasm:
	$(EMCC) src/worker.c -O3 -s WASM=1 -s "EXPORTED_FUNCTIONS=['_process_micro_task']" --no-entry -o $(WASM_OUT)

native-test:
	mkdir -p $(BUILD_DIR)
	$(CC) $(CFLAGS) -Itests -Isrc tests/test_worker.c -o $(NATIVE_TEST)
	./$(NATIVE_TEST)

clean:
	rm -rf $(BUILD_DIR) $(WASM_OUT) tests/test_worker_native
