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
  const addOperationMarkers = (operationId, operation) => {
    const path = operation.path.replace(/^\/api\/v1(?=\/|$)/, '');
    markers.add(operationId);
    markers.add(path);
    markers.add(`/api/v1${path}`);
  };
  for (const [operationId, operation] of Object.entries(operatorContract.operations)) {
    if (!isOperatorApiPath(operation.path)) continue;
    addOperationMarkers(operationId, operation);
  }
  for (const [operationId, operation] of operatorOperations(memberContract)) {
    addOperationMarkers(operationId, operation);
  }
  return markers;
}
