# Changelog

## [0.3.0](https://github.com/hsnaydd/xstyle/compare/v0.2.0...v0.3.0) (2026-12-16)


### ⚠ BREAKING CHANGES

* when `css()` merges an array, `undefined` keeps the earlier value instead of removing it, and a later shorthand removes the longhands it covers.

### Features

* add merge() for style declarations ([1905c15](https://github.com/hsnaydd/xstyle/commit/1905c15829318e051554ac3ccb3318500e87fb2c))


### Bug Fixes

* drop the development checks from production bundles ([6c2a3cf](https://github.com/hsnaydd/xstyle/commit/6c2a3cf626e878076d166642891dff63011c85a2))
* order margin and padding rules from broad to narrow ([cba5ac2](https://github.com/hsnaydd/xstyle/commit/cba5ac2de2702f649df529c82a6b15ce0b0839cf))
* run development warnings in the browser ([85f62c6](https://github.com/hsnaydd/xstyle/commit/85f62c625f1542668b92ebe91b62234ccd181c6b))

## [0.2.0](https://github.com/hsnaydd/xstyle/compare/v0.1.0...v0.2.0) (2026-11-26)


### ⚠ BREAKING CHANGES

* Node.js ^22.22.0 or >=24 is now required.

### Bug Fixes

* pick up config changes in watch mode and the Vite dev server ([a31d00f](https://github.com/hsnaydd/xstyle/commit/a31d00f43ff1c128f5c682792e35b7ff8ce55497))


### Build System

* require Node.js ^22.22.0 or &gt;=24 ([cfa0e98](https://github.com/hsnaydd/xstyle/commit/cfa0e98a988097e44876c2ab56ec43c772eb3c79))

## [0.1.0](https://github.com/hsnaydd/xstyle/compare/v0.0.1...v0.1.0) (2026-07-30)


### Features

* config-driven atomic CSS style engine ([cb2845f](https://github.com/hsnaydd/xstyle/commit/cb2845f0c1fd7eca3e0cbeb9c911240288c402ab))
