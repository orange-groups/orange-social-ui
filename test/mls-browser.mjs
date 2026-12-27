// Local browser acceptance check. Serve beside the extracted @wireapp/core-crypto 12.0.0 dist files.
import { initWasmModule, CoreCrypto, Database, ClientId, DeviceId, Uuid, Credential,
  CipherSuite, ConversationId, KeyPackage, Welcome } from './corecrypto.js'

export async function checkMls() {
  await initWasmModule({ onFatal: async error => { throw error } })
  const encode = new TextEncoder()
  const group = await ConversationId.create(encode.encode(crypto.randomUUID()))
  const alice = crypto.randomUUID()
  let bundle
  const transport = {
    async sendCommitBundle(value) { bundle = value },
    async prepareForTransport() { throw new Error('History sharing disabled') },
  }
  async function device(user, number) {
    const client = await ClientId.create(await Uuid.create(user), await DeviceId.create(number), 'orange.test')
    const sdk = await CoreCrypto.new(await Database.inMemory())
    const credential = await Credential.basic(CipherSuite.Mls128Dhkemx25519Aes128gcmSha256Ed25519, client)
    const ref = await sdk.transaction(async ctx => {
      await ctx.mlsInit(client, transport)
      return ctx.addCredential(credential)
    })
    return { sdk, client, ref }
  }
  const a = await device(alice, 1n)
  const b = await device(crypto.randomUUID(), 2n)
  const laptop = await device(alice, 3n)
  await a.sdk.transaction(ctx => ctx.createConversation(group, a.ref))
  async function add(member) {
    const key = await member.sdk.transaction(ctx => ctx.generateKeyPackage(member.ref))
    const packet = await KeyPackage.create(await key.serialize())
    await a.sdk.transaction(ctx => ctx.addClientsToConversation(group, [packet]))
    const welcome = await Welcome.create(await bundle.welcome.serialize())
    const joined = await member.sdk.transaction(ctx => ctx.processWelcomeMessage(welcome))
    if (!await joined.equals(group)) throw new Error('Unexpected group')
  }
  await add(b)
  const send = (member, text) => member.sdk.transaction(ctx => ctx.encryptMessage(group, encode.encode(text)))
  const receive = (member, bytes) => member.sdk.transaction(ctx => ctx.decryptMessage(group, bytes))
  async function verify(member, sender, bytes, text) {
    const { inner } = await receive(member, bytes)
    if (!await inner.senderClientId.equals(sender.client) || new TextDecoder().decode(inner.plaintext) !== text)
      throw new Error('Message did not round trip')
  }
  // Keep the pending ciphertext and the new sender state in the same SDK transaction.
  const first = await a.sdk.transaction(async ctx => {
    const packet = await ctx.encryptMessage(group, encode.encode('Tin nhắn đầu tiên'))
    await ctx.setData(packet)
    return packet
  })
  const retry = await a.sdk.transaction(ctx => ctx.getData())
  if (first.length !== retry?.length || first.some((byte, i) => byte !== retry[i])) throw new Error('Retry changed')
  await verify(b, a, first, 'Tin nhắn đầu tiên')
  await add(laptop)
  await receive(b, bundle.commit)
  const reply = await send(b, 'Xin chào')
  await verify(a, b, reply, 'Xin chào')
  await verify(laptop, b, reply, 'Xin chào')
  for (const [client, packet] of [[b, first], [laptop, first], [a, reply]]) {
    const accepted = await receive(client, packet).then(() => true, () => false)
    if (accepted) throw new Error('Replay or pre-join message accepted')
  }
  return 'MLS: two accounts, three devices, two epochs passed'
}
