import { describe, expect, it } from 'vitest';
import { emptyViewModel, normalizeManifestStore } from './normalize';
import verified from './__fixtures__/verified-camera.json';
import aiEdited from './__fixtures__/ai-edited.json';
import tampered from './__fixtures__/tampered.json';
import untrusted from './__fixtures__/untrusted.json';

const loaded = { trustListLoaded: true };

describe('normalizeManifestStore', () => {
  it('returns "none" for null / empty stores', () => {
    expect(normalizeManifestStore(null, loaded).verdict.state).toBe('none');
    expect(normalizeManifestStore({}, loaded).hasManifest).toBe(false);
    expect(normalizeManifestStore({ manifests: {} }, loaded).verdict.state).toBe('none');
    expect(emptyViewModel(loaded).raw).toBeNull();
  });

  it('verifies a clean, trusted file', () => {
    const vm = normalizeManifestStore(verified, loaded);
    expect(vm.verdict).toEqual({ state: 'verified', reasons: [] });
    expect(vm.signer).toMatchObject({
      name: 'ExampleCam Inc.',
      commonName: 'ExampleCam Signing Key',
      algorithm: 'Es256',
      trust: 'trusted',
      signedAt: '2024-05-01T12:00:00Z',
    });
    expect(vm.tool).toMatchObject({ name: 'ExampleCam Firmware', version: '1.2', device: 'ExampleCam EC-100' });
    expect(vm.ai.level).toBe('not-ai');
    expect(vm.timeline).toHaveLength(1);
    expect(vm.timeline[0]).toMatchObject({ label: 'Created', software: 'ExampleCam Firmware 1.2' });
    expect(vm.validation.find((v) => v.code === 'signingCredential.ocsp.skipped')?.level).toBe('info');
    expect(vm.raw).toBe(verified);
  });

  it('flags files modified after signing as caution/modified', () => {
    const vm = normalizeManifestStore(tampered, loaded);
    expect(vm.verdict.state).toBe('caution');
    expect(vm.verdict.reasons).toEqual(['modified']);
    const item = vm.validation.find((v) => v.code === 'assertion.dataHash.mismatch');
    expect(item?.level).toBe('failure');
    expect(item?.title).toMatch(/changed after signing/i);
    expect(item?.where).toBe('c2pa.assertions/c2pa.hash.data');
  });

  it('flags untrusted signers (trust list loaded)', () => {
    const vm = normalizeManifestStore(untrusted, loaded);
    expect(vm.verdict).toEqual({ state: 'caution', reasons: ['untrusted'] });
    expect(vm.signer?.trust).toBe('untrusted');
    expect(vm.signer?.name).toBe('Test Signer');
    expect(vm.tool?.name).toBe('Some Test Tool');
    expect(vm.timeline[0].label).toBe('Created'); // assertions given as object map
  });

  it('reports "trust-unchecked" when no trust list was loaded', () => {
    const vm = normalizeManifestStore(untrusted, { trustListLoaded: false });
    expect(vm.verdict.reasons).toEqual(['trust-unchecked']);
  });

  it('is not "verified" when trust cannot be established even without failures', () => {
    const store = {
      active_manifest: 'a',
      manifests: { a: { signature_info: { issuer: 'X' } } },
      validation_status: [{ code: 'claimSignature.validated' }, { code: 'assertion.dataHash.match' }],
    };
    expect(normalizeManifestStore(store, loaded).verdict.reasons).toEqual(['trust-unchecked']);
  });

  it('handles other failures as "invalid" and can combine reasons', () => {
    const store = {
      active_manifest: 'a',
      manifests: { a: {} },
      validation_status: [
        { code: 'claimSignature.mismatch' },
        { code: 'assertion.dataHash.mismatch' },
        { code: 'signingCredential.untrusted' },
      ],
    };
    const vm = normalizeManifestStore(store, loaded);
    expect(vm.verdict.reasons).toEqual(['modified', 'invalid', 'untrusted']);
  });

  it('handles the legacy validation_status shape, ordered timeline, ingredients and inherited AI', () => {
    const vm = normalizeManifestStore(aiEdited, loaded);
    expect(vm.verdict.state).toBe('verified');
    expect(vm.timeline.map((t) => t.label)).toEqual([
      'Opened existing file',
      'Cropped',
      'Filter applied',
      'Custom thing v2',
    ]);
    expect(vm.timeline[0].description).toBe('Opened the generated image');
    expect(vm.timeline[1].description).toBe('Cropped to 4:5');
    expect(vm.timeline[2].software).toBe('Example Editor 9.0');
    expect(vm.ingredients).toHaveLength(1);
    expect(vm.ingredients[0]).toMatchObject({
      title: 'generated-base.png',
      relationshipLabel: 'Original (parent)',
      hasProvenance: true,
      thumbnailFormat: 'image/jpeg',
    });
    expect(vm.ingredients[0].thumbnailUri).toContain('c2pa.thumbnail');
    expect(vm.ai.level).toBe('generated');
    expect(vm.ai.evidence).toEqual([
      expect.objectContaining({
        sourceType: 'trainedAlgorithmicMedia',
        origin: 'earlier-version',
        where: 'generated-base.png',
      }),
    ]);
  });

  it('detects composite AI from direct action digitalSourceType', () => {
    const store = {
      active_manifest: 'a',
      manifests: {
        a: {
          assertions: [
            {
              label: 'c2pa.actions.v2',
              data: {
                actions: [
                  { action: 'c2pa.placed', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/compositeWithTrainedAlgorithmicMedia' },
                  { action: 'c2pa.edited', digitalSourceType: 'http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture' },
                ],
              },
            },
          ],
        },
      },
    };
    const vm = normalizeManifestStore(store, loaded);
    expect(vm.ai.level).toBe('composite');
    expect(vm.timeline[0].aiLevel).toBe('composite');
    expect(vm.timeline[1].aiLevel).toBeUndefined();
  });

  it('reports ingredient validation problems in plain English', () => {
    const store = {
      active_manifest: 'a',
      manifests: {
        a: {
          ingredients: [{ title: 'x.jpg', validation_status: [{ code: 'assertion.dataHash.mismatch' }] }],
        },
      },
    };
    expect(normalizeManifestStore(store, loaded).ingredients[0].problems).toEqual(['Image data was changed after signing']);
  });
});
