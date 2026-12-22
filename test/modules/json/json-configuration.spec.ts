// deck.gl
// SPDX-License-Identifier: MIT
// Copyright (c) vis.gl contributors

import {test, expect} from 'vitest';

import {JSONConfiguration} from '@deck.gl/json';
import {JSON_CONFIGURATION} from './json-configuration-for-deck';

test('JSONConfiguration#import', () => {
  expect(JSONConfiguration, 'JSONConfiguration imported').toBeTruthy();
});

test('JSONConfiguration#create', () => {
  const configuration = new JSONConfiguration(JSON_CONFIGURATION);
  expect(configuration, 'JSONConfiguration created').toBeTruthy();
});

test('JSONConfiguration#merge', () => {
  const postProcessConvertedJson = json => ({...json, tagged: true});
  const configuration = new JSONConfiguration({
    classes: {RootClass: class RootClass {}},
    convertFunction: value => () => value
  });

  configuration.merge({
    functions: {sum: ({left, right}) => left + right},
    postProcessConvertedJson
  });

  expect(configuration.config.classes.RootClass, 'classes merged').toBeTruthy();
  expect(configuration.config.functions.sum({left: 1, right: 2}), 'functions merged').toBe(3);
  expect(configuration.convertFunction('x')({}), 'convertFunction merged').toBe('x');
  expect(configuration.postProcessConvertedJson({}), 'postProcessConvertedJson merged').toEqual({
    tagged: true
  });
});

test('JSONConfiguration#getProps', () => {
  const preProcessClassProps = (_Class, props) => ({...props, processed: true});
  const configuration = new JSONConfiguration({
    classes: {RootClass: class RootClass {}},
    functions: {identity: ({value}) => value},
    preProcessClassProps
  });

  const props = configuration.getProps();

  expect(props.classes?.RootClass, 'getProps should include config values').toBeTruthy();
  expect(props.functions?.identity({value: 7}), 'getProps should include merged functions').toBe(7);
  expect(props.preProcessClassProps, 'getProps should include hooks').toBe(preProcessClassProps);
});

test('JSONConfiguration#merge ignores __proto__ keys', () => {
  const configuration = new JSONConfiguration(
    JSON.parse('{"__proto__": {"polluted": true}, "constants": {"__proto__": {"polluted": true}}}')
  );

  expect(({} as any).polluted, 'Object.prototype unchanged').toBeUndefined();
  expect(configuration.config.constants.polluted, 'catalog prototype unchanged').toBeUndefined();
  expect(Object.getPrototypeOf(configuration.config.constants), 'catalog is a plain object').toBe(
    Object.prototype
  );
});

test('JSONConfiguration#merge keeps configurations separate', () => {
  const first = new JSONConfiguration({constants: {FIRST: 1}});
  const second = new JSONConfiguration({constants: {SECOND: 2}});
  const logger = {log: () => {}, warn: () => {}, error: () => {}};
  first.merge({log: logger});

  expect(second.config.constants.FIRST, 'catalogs not shared').toBeUndefined();
  expect(JSONConfiguration.defaultProps.constants, 'defaultProps unchanged').toEqual({});
  expect(first.config.log, 'log replaced').toBe(logger);
  expect(console.log, 'console unchanged').not.toBe(logger.log);
});

test('JSONConfiguration#merge keeps values that a merged configuration leaves at their defaults', () => {
  const React = {createElement: () => null};
  const logger = {log: () => {}, warn: () => {}, error: () => {}};
  const configuration = new JSONConfiguration({React, log: logger});
  configuration.merge(new JSONConfiguration({constants: {VALUE: 1}}).getProps());

  expect(configuration.config.React, 'React kept').toBe(React);
  expect(configuration.config.log, 'log kept').toBe(logger);
  expect(configuration.config.constants.VALUE, 'catalog merged').toBe(1);
});
