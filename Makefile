.PHONY: serve build clean check help

# Default target
help:
	@echo "reihan.org - Zola static site"
	@echo ""
	@echo "Usage:"
	@echo "  make serve        Start dev server (staging config, http://127.0.0.1:1111)"
	@echo "  make build        Production build"
	@echo "  make build-staging  Staging build"
	@echo "  make check        Validate the project"
	@echo "  make clean        Remove build output"

serve:
	zola serve --config config.staging.toml

build:
	zola build

build-staging:
	zola build --config config.staging.toml

check:
	zola check

clean:
	rm -rf public/
