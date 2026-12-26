const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether `value` can be a record id (ids reach services from URLs). */
export function isId(value: string): boolean {
  return uuidPattern.test(value);
}
