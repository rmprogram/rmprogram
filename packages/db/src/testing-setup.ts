import { dropTestDatabases, prepareTemplate } from './testing.ts'

export async function setup(): Promise<void> { await prepareTemplate() }
export async function teardown(): Promise<void> { await dropTestDatabases() }
