# Cycladic Figurines Atlas Makefile

.PHONY: all install format format-check analyze test test-ci fix build icons photos models crop-editor map upgrade

all: format-check analyze test

install:
	npm ci

format:
	@true

format-check:
	@python3 -c "import pathlib, sys; exts={'.md','.html','.yml','.yaml','.json','.js','.mjs','.css','.py','.svg'}; skip={'.git','node_modules','dist','.cache'}; files=[p for p in pathlib.Path('.').rglob('*') if p.is_file() and not skip.intersection(p.parts) and p.suffix in exts]; bad_crlf=[str(p) for p in files if b'\r\n' in p.read_bytes()]; bad_ws=[str(p) for p in files if any(line.endswith((' ', '\t')) for line in p.read_text(encoding='utf-8').splitlines())]; msgs=[]; bad_crlf and msgs.append('CRLF line endings: '+', '.join(bad_crlf)); bad_ws and msgs.append('Trailing whitespace: '+', '.join(bad_ws)); sys.exit('\n'.join(msgs) if msgs else 0)"

analyze:
	node scripts/test.mjs --static-only

test:
	node scripts/test.mjs

test-ci: format-check analyze
	node scripts/test.mjs --static-only

fix:
	@python3 -c "import pathlib; exts={'.md','.html','.yml','.yaml','.json','.js','.mjs','.css','.py','.svg'}; skip={'.git','node_modules','dist','.cache'}; [p.write_text('\n'.join(line.rstrip() for line in p.read_text(encoding='utf-8').replace('\r\n','\n').splitlines())+'\n', encoding='utf-8') for p in pathlib.Path('.').rglob('*') if p.is_file() and not skip.intersection(p.parts) and p.suffix in exts]"

build:
	node scripts/build.mjs

icons:
	node scripts/build-icons.mjs

photos:
	node scripts/fetch-photos.mjs --optimize-only

models:
	node scripts/fetch-models.mjs --sync

crop-editor:
	node scripts/crop-editor.mjs

map:
	node scripts/build-map.mjs && node scripts/build.mjs

upgrade:
	@echo "Workflow action SHAs in .github/workflows are updated weekly by Dependabot."
