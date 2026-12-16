export function containsOperationId(content, operationId) {
  return [
    `"${operationId}"`,
    `'${operationId}'`,
    `\`${operationId}\``,
  ].some((literal) => content.includes(literal));
}

export function containsApiPath(content, path) {
  return [
    `"${path}"`,
    `'${path}'`,
    `\`${path}\``,
  ].some((literal) => content.includes(literal));
}
