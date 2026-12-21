import assert from 'node:assert/strict'
import test from 'node:test'
import { isInstitutionalProofPath } from '../src/lib/institutionalProofPath.ts'

test('institutional proof paths stay under public/ and image extensions', () => {
  assert.equal(isInstitutionalProofPath('public/abc-123.jpg'), true)
  assert.equal(isInstitutionalProofPath('public/folder/file.webp'), true)
  assert.equal(isInstitutionalProofPath('public/x.PNG'), true)
  assert.equal(isInstitutionalProofPath('../secret.jpg'), false)
  assert.equal(isInstitutionalProofPath('private/abc.jpg'), false)
  assert.equal(isInstitutionalProofPath('public/abc.pdf'), false)
  assert.equal(isInstitutionalProofPath(''), false)
})
