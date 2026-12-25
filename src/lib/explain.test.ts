import { describe, expect, it } from 'vitest';
import {
  actionLabel,
  classifyCode,
  describeDigitalSourceType,
  describeVerdict,
  explainValidationCode,
  isTamperCode,
  isUntrustedCode,
} from './explain';

describe('explainValidationCode', () => {
  it('maps known codes to friendly text', () => {
    expect(explainValidationCode('assertion.dataHash.mismatch').title).toMatch(/changed after signing/i);
    expect(explainValidationCode('signingCredential.untrusted').plain).toMatch(/trust list/i);
  });
  it('falls back gracefully for unknown codes', () => {
    const a = explainValidationCode('something.new.mismatch');
    expect(a.title).toBe('A fingerprint check failed');
    const b = explainValidationCode('weird.code', 'hello');
    expect(b.plain).toContain('hello');
    expect(explainValidationCode('weird.other.validated').title).toBe('Check passed');
  });
});

describe('classifyCode', () => {
  it('classifies success / info / failure', () => {
    expect(classifyCode('claimSignature.validated')).toBe('success');
    expect(classifyCode('assertion.dataHash.match')).toBe('success');
    expect(classifyCode('signingCredential.ocsp.skipped')).toBe('info');
    expect(classifyCode('assertion.dataHash.mismatch')).toBe('failure');
    expect(classifyCode('signingCredential.untrusted')).toBe('failure');
  });
  it('recognises tamper and untrusted codes', () => {
    expect(isTamperCode('assertion.bmffHash.mismatch')).toBe(true);
    expect(isTamperCode('assertion.hashedURI.mismatch')).toBe(true);
    expect(isTamperCode('claimSignature.mismatch')).toBe(false);
    expect(isUntrustedCode('timeStamp.untrusted')).toBe(true);
  });
});

describe('actionLabel', () => {
  it('uses readable labels', () => {
    expect(actionLabel('c2pa.cropped')).toBe('Cropped');
    expect(actionLabel('c2pa.color_adjustments')).toBe('Color adjustments');
  });
  it('humanizes unknown actions', () => {
    expect(actionLabel('adobe.someNewThing')).toBe('Some new thing');
    expect(actionLabel('c2pa.brand_new')).toBe('Brand new');
  });
});

describe('describeDigitalSourceType', () => {
  it('classifies AI source types by the last URI segment', () => {
    expect(describeDigitalSourceType('http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia').level).toBe('generated');
    expect(describeDigitalSourceType('http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia').level).toBe('composite');
    expect(describeDigitalSourceType('http://c2pa.org/digitalsourcetype/algorithmicMedia').level).toBe('algorithmic');
    expect(describeDigitalSourceType('digitalCapture').level).toBe('not-ai');
    expect(describeDigitalSourceType('http://example.com/ns#mystery').level).toBe('unspecified');
  });
});

describe('describeVerdict', () => {
  it('says no-credentials does not mean fake', () => {
    expect(describeVerdict('none', []).body).toMatch(/does NOT mean the image is fake/);
  });
  it('lists a point per caution reason', () => {
    const c = describeVerdict('caution', ['modified', 'untrusted']);
    expect(c.points.map((p) => p.reason)).toEqual(['modified', 'untrusted']);
  });
});
