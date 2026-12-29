import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHtml } from '../../skills/parity-gates/scripts/lib/html.mjs';
import { pageResolver } from '../../skills/parity-gates/scripts/lib/page-scripts.mjs';

const PAGE = 'https://www.example.com/about/';
const BASE = '<base href="https://widgets.example.net/app/">';
const SVG = `<svg><template><foreignObject>${BASE}</foreignObject></template></svg>`;
const MATHML = `<math><template><annotation-xml encoding="text/html">${BASE}</annotation-xml></template></math>`;

for (const [name, markup] of [['SVG', SVG], ['MathML', MATHML]]) {
  test(`an HTML base under a ${name} template resolves relative scripts off-site`, () => {
    const resolve = pageResolver(parseHtml(`${markup}<base href="/"><script src="widget.js"></script>`), PAGE);
    assert.equal(resolve('widget.js'), 'https://widgets.example.net/app/widget.js');
    assert.equal(resolve('/_astro/reveal.js'), 'https://widgets.example.net/_astro/reveal.js');
  });

  test(`an HTML template keeps a nested ${name} base inert`, () => {
    const resolve = pageResolver(parseHtml(`<template>${markup}</template><base href="/safe/">`), PAGE);
    assert.equal(resolve('widget.js'), 'https://www.example.com/safe/widget.js');
  });
}

test('a base inside an HTML template is ignored even without a later active base', () => {
  const resolve = pageResolver(parseHtml(`<template>${BASE}</template>`), PAGE);
  assert.equal(resolve('widget.js'), 'https://www.example.com/about/widget.js');
});
