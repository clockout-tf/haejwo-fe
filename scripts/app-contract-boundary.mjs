import assert from 'node:assert/strict';

export function isOperatorApiPath(path) {
  return /(?:^|\/)ops(?:\/|$)/.test(path);
}

export function operatorOperations(contract) {
  return Object.entries(contract.operations).filter(([, operation]) =>
    isOperatorApiPath(operation.path),
  );
}

export function assertMemberContractExcludesOperatorApis(contract) {
  const leakedOperations = operatorOperations(contract).map(([operationId, operation]) =>
    `${operationId} (${operation.path})`,
  );
  assert.equal(
    leakedOperations.length,
    0,
    `Member API contract includes operator routes: ${leakedOperations.join(', ')}`,
  );
}

export function operatorApiMarkers(operatorContract, memberContract) {
  const markers = new Set();
  for (const [operationId, operation] of Object.entries(operatorContract.operations)) {
    if (!isOperatorApiPath(operation.path)) continue;
    markers.add(operationId);
    markers.add(operation.path);
    markers.add(`/api/v1${operation.path}`);
  }
  for (const [operationId, operation] of operatorOperations(memberContract)) {
    markers.add(operationId);
    markers.add(operation.path);
    markers.add(`/api/v1${operation.path}`);
  }
  return markers;
}
