import database from '../data/cards.json'
import signatureDatabase from '../data/signatures.json'

export const DIMENSIONS = [
  { id: 'chaos', name: '混沌', short: '混', color: '#b9a0dc' },
  { id: 'barren', name: '荒芜', short: '荒', color: '#d0a768' },
  { id: 'disqualification', name: '失格', short: '失', color: '#75b7ac' },
  { id: 'calamity', name: '厄孳', short: '厄', color: '#d4777e' },
]

export const CARD_LIST = database.cards
export const CARD_MAP = Object.fromEntries(CARD_LIST.map((card) => [card.id, card]))
export const SIGNATURE_LIST = signatureDatabase.signatures
export const SIGNATURE_MAP = Object.fromEntries(SIGNATURE_LIST.map((signature) => [signature.id, signature]))
export const DEFAULT_SIGNATURE_ID = '0'
export const MAX_SIGNATURE_LOADOUT = 3
export const OTHER_PLAYER = { user: 'ai', ai: 'user' }
export const HAND_LIMIT = 8
export const DECK_LIMIT = 60
export const DISCARD_LIMIT = 60
export const MAX_ROUNDS = 9
export const DECK_MIN_SIZE = 30
export const DECK_MAX_SIZE = 40
export const CARD_COPY_LIMIT = 3
export const LEVEL_DECK_LIMITS = { 灾祸: 12, 崩坏: 7, 终末: 3 }
export const SERIES_OPTIONS = ['均衡', 'A', 'B', 'C', 'O', 'Y']
export const PLAYABLE_CARD_LIST = CARD_LIST.filter((card) => card.id !== 'O1000' && !card.keywords.includes('衍生'))
export const ZONE_DISPLAY_ORDER = ['终末', '崩坏', '灾祸', '萌芽', '纯净', '隐秘']
export const LEVEL_ORDER = ['终末', '崩坏', '灾祸', '隐秘', '萌芽', '纯净']
export const MAX_CHAIN_DEPTH = 32

export const DEFAULT_RECIPE = [
  ['A21', 3], ['A22', 3], ['A23', 3], ['A25', 3], ['A26', 3],
  ['A36', 3], ['A48', 3], ['A53', 2], ['A66', 2], ['A68', 2],
  ['B19', 1], ['C31', 1], ['C32', 1],
]

const BASE_STAT_MINIMUM = 0
const BASE_STAT_MAXIMUM = 6
const zoneDisplayRank = Object.fromEntries(ZONE_DISPLAY_ORDER.map((level, index) => [level, index]))

let uidCounter = 0
const clone = (value) => structuredClone(value)
const clampBaseStat = (value) => Math.max(BASE_STAT_MINIMUM, Math.min(BASE_STAT_MAXIMUM, value))

function hashSeed(seed) {
  const source = String(seed ?? '')
  let hash = 2166136261
  for (let index = 0; index < source.length; index += 1) {
    hash ^= source.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function nextRngState(state) {
  let value = (state + 0x6D2B79F5) >>> 0
  let mixed = Math.imul(value ^ (value >>> 15), value | 1)
  mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
  return {
    state: value,
    value: ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296,
  }
}

function createSeededRandom(seed) {
  let state = hashSeed(seed)
  return {
    next() {
      const next = nextRngState(state)
      state = next.state
      return next.value
    },
    currentState() {
      return state
    },
  }
}

export function randomSeed() {
  return `${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffffff).toString(36)}`
}

export function seededRandom(seed) {
  return createSeededRandom(seed).next
}

function drawRandom(state) {
  if (typeof state?.rngState !== 'number') return Math.random()
  const next = nextRngState(state.rngState)
  state.rngState = next.state
  return next.value
}

export function definition(card) {
  return CARD_MAP[card.cardId || card.id]
}

function baseStatValue(value) {
  return typeof value === 'number' ? clampBaseStat(value) : 0
}

export function effectiveStats(card) {
  const result = {}
  for (const dim of DIMENSIONS) {
    const base = baseStatValue(card.stats?.[dim.id])
    const permanent = card.permanentStats?.[dim.id] || 0
    const temporary = card.tempStats?.[dim.id] || 0
    const aura = card.auraStats?.[dim.id] || 0
    result[dim.id] = Math.floor(base + permanent + temporary + aura)
  }
  return result
}

export function resolveStats(card, rng = Math.random) {
  const result = {}
  for (const dim of DIMENSIONS) {
    const baseValue = card.stats?.[dim.id]
    if (baseValue === '?') {
      const randomBase = 1 + Math.floor(rng() * 6)
      result[dim.id] = Math.floor(randomBase + (card.auraStats?.[dim.id] || 0))
      continue
    }
    const permanent = card.permanentStats?.[dim.id] || 0
    const aura = card.auraStats?.[dim.id] || 0
    const temporary = card.tempStats?.[dim.id] || 0
    result[dim.id] = Math.floor(baseStatValue(baseValue) + permanent + temporary + aura)
  }
  return result
}

export function displayStat(card, dim) {
  const base = card.stats?.[dim]
  if (base === '-' || base === '?') return base
  return effectiveStats(card)[dim]
}

function makeInstance(cardId, owner, generated = false) {
  const def = CARD_MAP[cardId]
  uidCounter += 1
  return {
    uid: `${owner}-${Date.now().toString(36)}-${uidCounter}`,
    cardId,
    owner,
    stats: clone(def.stats),
    keywords: [...def.keywords],
    permanentStats: {},
    tempStats: {},
    auraStats: {},
    tempExpiryRound: null,
    triggerRemaining: def.triggerLimit ?? null,
    generated,
    faceUp: false,
  }
}

export function shuffle(items, rng = Math.random) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(rng() * (index + 1))
    ;[result[index], result[randomIndex]] = [result[randomIndex], result[index]]
  }
  return result
}

export function randomDimensions(rng = Math.random) {
  return shuffle(DIMENSIONS.map((dim) => dim.id), rng).slice(0, 2)
}

export function validateSignatureLoadout(ids) {
  const errors = []
  const list = Array.isArray(ids) ? ids.filter(Boolean) : []
  if (list.length > MAX_SIGNATURE_LOADOUT) errors.push(`署名至多携带${MAX_SIGNATURE_LOADOUT}张`)
  if (new Set(list).size !== list.length) errors.push('署名不可重复携带')
  for (const id of list) {
    if (!SIGNATURE_MAP[id]) errors.push(`未知署名：${id}`)
  }
  return { valid: errors.length === 0, errors: [...new Set(errors)] }
}

function makeSignatureInstance(id, owner) {
  const def = SIGNATURE_MAP[id] || SIGNATURE_MAP[DEFAULT_SIGNATURE_ID]
  uidCounter += 1
  return {
    uid: `${owner}-signature-${uidCounter}`,
    id: def.id,
    owner,
    trigger: def.trigger,
    effect: def.effect,
    chargesRemaining: def.charges ?? null,
    faceUp: false,
  }
}

export function signatureLabel(signature) {
  const def = SIGNATURE_MAP[signature?.id || signature]
  return def ? `${def.id}-${def.name}` : '0-序言'
}

export function signatureText(signature) {
  const def = SIGNATURE_MAP[signature?.id || signature]
  if (!def) return SIGNATURE_MAP[DEFAULT_SIGNATURE_ID].text
  if (def.charges == null || signature?.chargesRemaining == null) return def.text
  return def.text.replace(/巡礼\d+/, `巡礼${signature.chargesRemaining}`)
}

function randomSignatureChoices(state, count = 3) {
  const pool = SIGNATURE_LIST.filter((signature) => signature.id !== DEFAULT_SIGNATURE_ID)
  return shuffle(pool, () => drawRandom(state)).slice(0, count).map((signature) => signature.id)
}

function chooseAiSignatureId(state) {
  const loadout = state.signatureLoadouts?.ai || []
  const pool = loadout.length
    ? loadout.filter((id) => SIGNATURE_MAP[id])
    : SIGNATURE_LIST.filter((signature) => signature.id !== DEFAULT_SIGNATURE_ID).map((signature) => signature.id)
  if (!pool.length) return DEFAULT_SIGNATURE_ID
  const deckSeries = new Set(state.decks.ai.map((card) => definition(card).series))
  const matching = pool.filter((id) => deckSeries.has(SIGNATURE_MAP[id].series))
  const candidates = matching.length ? matching : pool
  return candidates[Math.floor(drawRandom(state) * candidates.length)]
}

export function normalizeDeckRecipe(recipe) {
  if (!Array.isArray(recipe)) return []
  return recipe
    .map(([id, count]) => [id, Math.max(0, Math.floor(Number(count) || 0))])
    .filter(([, count]) => count > 0)
}

export function validateDeckRecipe(recipe) {
  const errors = []
  const levelCounts = {}
  const cardCounts = {}
  let total = 0

  for (const [id, count] of normalizeDeckRecipe(recipe)) {
    const def = CARD_MAP[id]
    if (!def) {
      errors.push(`未知卡牌：${id}`)
      continue
    }
    if (id === 'O1000') {
      errors.push('O1000是系统备用卡，不能进入卡组')
      continue
    }
    if (def.keywords.includes('衍生')) {
      errors.push(`${def.id}－${def.name}是衍生牌，不能进入卡组`)
      continue
    }
    if (count > CARD_COPY_LIMIT) errors.push(`「${def.name}」同名至多${CARD_COPY_LIMIT}张`)
    total += count
    cardCounts[id] = (cardCounts[id] || 0) + count
    levelCounts[def.level] = (levelCounts[def.level] || 0) + count
    const levelLimit = LEVEL_DECK_LIMITS[def.level]
    if (levelLimit && levelCounts[def.level] > levelLimit) {
      errors.push(`${def.level}级合计至多${levelLimit}张`)
    }
  }

  if (total < DECK_MIN_SIZE) errors.push(`卡组至少${DECK_MIN_SIZE}张`)
  if (total > DECK_MAX_SIZE) errors.push(`卡组至多${DECK_MAX_SIZE}张`)

  return {
    valid: errors.length === 0,
    total,
    levelCounts,
    cardCounts,
    errors: [...new Set(errors)],
  }
}

export function buildRandomDeckRecipe({ tendency = '均衡', rng = Math.random } = {}) {
  const targetSize = DECK_MIN_SIZE + Math.floor(rng() * (DECK_MAX_SIZE - DECK_MIN_SIZE + 1))
  const recipe = new Map()
  const cardCounts = {}
  const levelCounts = {}

  const canAdd = (def) => {
    if ((cardCounts[def.id] || 0) >= CARD_COPY_LIMIT) return false
    const levelLimit = LEVEL_DECK_LIMITS[def.level]
    return !levelLimit || (levelCounts[def.level] || 0) < levelLimit
  }
  const addCard = (def) => {
    recipe.set(def.id, (recipe.get(def.id) || 0) + 1)
    cardCounts[def.id] = (cardCounts[def.id] || 0) + 1
    levelCounts[def.level] = (levelCounts[def.level] || 0) + 1
  }
  const fill = (pool, amount) => {
    for (let index = 0; index < amount; index += 1) {
      const legal = pool.filter(canAdd)
      if (!legal.length) return false
      addCard(legal[Math.floor(rng() * legal.length)])
    }
    return true
  }

  if (tendency !== '均衡') {
    const selectedPool = PLAYABLE_CARD_LIST.filter((card) => card.series === tendency)
    const selectedTarget = Math.round(targetSize * (0.45 + rng() * 0.2))
    fill(selectedPool, selectedTarget)
  }
  fill(PLAYABLE_CARD_LIST, targetSize - [...recipe.values()].reduce((sum, count) => sum + count, 0))

  return [...recipe.entries()]
}

export function buildDeck(owner, recipe = DEFAULT_RECIPE, rng = Math.random) {
  const safeRecipe = validateDeckRecipe(recipe).valid ? normalizeDeckRecipe(recipe) : DEFAULT_RECIPE
  const instances = safeRecipe.flatMap(([id, count]) => Array.from({ length: count }, () => makeInstance(id, owner)))
  return shuffle(instances, rng)
}

function addLog(state, text, type = 'system') {
  state.logs.unshift({ id: `${Date.now()}-${Math.random()}`, round: state.round, text, type })
  state.logs = state.logs.slice(0, 80)
}

export function addCardToDeck(state, player, card) {
  if (state.decks[player].length >= DECK_LIMIT) return false
  state.decks[player].push(card)
  return true
}

function drawOne(state, player) {
  if (state.hands[player].length >= HAND_LIMIT) return null
  if (state.decks[player].length === 0 && state.discards[player].length > 0) {
    const recycled = shuffle(state.discards[player], () => drawRandom(state))
    state.decks[player] = recycled.slice(0, DECK_LIMIT)
    state.discards[player] = []
    addLog(state, `${player === 'user' ? '你' : '对手'}将弃牌区洗回牌库。`)
  }
  const card = state.decks[player].shift()
  if (!card) return null
  state.hands[player].push(card)
  return card
}

export function drawToFive(state, player) {
  while (state.hands[player].length < 5) {
    if (!drawOne(state, player)) break
  }
}

function activeSignature(state, player) {
  const signature = state.mounts?.[player]
  return signature?.faceUp ? signature : null
}

function applySignatureAura(state) {
  for (const card of state.board) {
    if (card) card.auraStats = {}
  }
  const floodActive = ['user', 'ai'].some((player) => {
    const signature = activeSignature(state, player)
    return signature && SIGNATURE_MAP[signature.id]?.effect === 'floodAura'
  })
  if (floodActive) {
    for (const card of state.board) {
      if (!card) continue
      card.auraStats.chaos = (card.auraStats.chaos || 0) + 1
      card.auraStats.disqualification = (card.auraStats.disqualification || 0) + 1
    }
  }
  const main = state.board[0]
  if (main?.faceUp && definition(main).effect === 'liberation') {
    for (const card of state.board) {
      if (!card || card === main || !card.faceUp || !card.keywords.includes('召集')) continue
      for (const dim of DIMENSIONS) {
        card.auraStats[dim.id] = (card.auraStats[dim.id] || 0) + 2
      }
    }
  }
}

function applySignatureMount(state, player, signature) {
  if (signature.effect === 'presentWorld') {
    for (const owner of ['user', 'ai']) {
      for (const card of state.decks[owner]) {
        const def = definition(card)
        if (def.level === '纯净' || def.level === '萌芽') {
          for (const dim of DIMENSIONS) modifyStat(state, card, dim.id, 1, 'permanent')
        }
      }
    }
    addLog(state, `${player === 'user' ? '你的' : '对手的'}「现世」令双方牌库中的纯净、萌芽卡四维永久＋1。`, 'effect')
    return
  }
  if (signature.effect === 'revolution') {
    const candidates = state.decks[player].filter((card) => card.keywords.includes('边界'))
    const targets = shuffle(candidates, () => drawRandom(state)).slice(0, Math.min(8, candidates.length))
    for (const card of targets) {
      if (!card.keywords.includes('召集')) card.keywords.push('召集')
    }
    addLog(state, `${player === 'user' ? '你的' : '对手的'}「革命」令牌库中${targets.length}张{边界}牌获得{召集}。`, 'effect')
  }
}

function mountSignature(state, player, signatureId, { faceUp = true, trigger = true } = {}) {
  const previous = state.mounts[player]
  if (previous) state.removedCards[player].push(previous)
  const signature = makeSignatureInstance(signatureId, player)
  signature.faceUp = faceUp
  state.mounts[player] = signature
  addLog(state, `${player === 'user' ? '你的' : '对手的'}署名「${signatureLabel(signature)}」${faceUp ? '公开并挂载' : '以暗牌状态挂载'}。`, 'important')
  if (faceUp && trigger && SIGNATURE_MAP[signature.id].trigger === '挂载') {
    applySignatureMount(state, player, signature)
  }
  applySignatureAura(state)
  return signature
}

export function selectSignature(source, signatureId) {
  if (source.phase !== 'signature') return source
  const choices = source.signatureLoadouts.user.length ? source.signatureLoadouts.user : source.signatureOptions.user
  if (signatureId && !choices.includes(signatureId)) return source
  const state = clone(source)
  state.signatureSelections.user = signatureId || DEFAULT_SIGNATURE_ID
  addLog(state, '你已完成署名选择，等待双方公开。')
  return state
}

export function confirmSignatures(source) {
  if (source.phase !== 'signature') return source
  const state = clone(source)
  const userId = state.signatureSelections.user || DEFAULT_SIGNATURE_ID
  const aiId = chooseAiSignatureId(state)
  state.signatureSelections.ai = aiId
  const players = [state.firstPlayer, OTHER_PLAYER[state.firstPlayer]]
  for (const player of players) {
    mountSignature(state, player, player === 'user' ? userId : aiId)
  }
  state.phase = 'play'
  drawToFive(state, 'user')
  drawToFive(state, 'ai')
  addLog(state, '署名挂载完成，第一次校订开始。', 'important')
  addLog(state, `本回合维度：${state.dimensions.map((id) => DIMENSIONS.find((dim) => dim.id === id).name).join('、')}。`)
  return state
}

export function replaceSignature(source, player, signatureId, { faceUp = true } = {}) {
  if (!SIGNATURE_MAP[signatureId] || !statePlayerValid(player)) return source
  const state = clone(source)
  const oldLabel = state.mounts[player] ? signatureLabel(state.mounts[player]) : null
  mountSignature(state, player, signatureId, { faceUp, trigger: true })
  addLog(state, `${player === 'user' ? '你的' : '对手的'}署名「${oldLabel}」被替换为「${signatureLabel(signatureId)}」。`, 'important')
  return state
}

function statePlayerValid(player) {
  return player === 'user' || player === 'ai'
}

function performPilgrimage(state, player, choice, targetUid = null) {
  const signature = activeSignature(state, player)
  const def = signature ? SIGNATURE_MAP[signature.id] : null
  if (!def || def.effect !== 'cosmicPilgrimage' || signature.chargesRemaining <= 0 || state.pilgrimageUsed[player]) return state
  signature.chargesRemaining -= 1
  state.pilgrimageUsed[player] = true
  const ownerText = player === 'user' ? '你' : '对手'
  if (choice === 1) {
    if (state.hands[player].length >= HAND_LIMIT) {
      addLog(state, `${ownerText}发动「寰宇」，但手牌已满，无法抽取。`, 'effect')
      return state
    }
    const index = state.decks[player].findIndex((card) => definition(card).trigger === '保留')
    if (index < 0) {
      addLog(state, `${ownerText}发动「寰宇」，牌库中没有具有[保留]的牌。`, 'effect')
      return state
    }
    const [card] = state.decks[player].splice(index, 1)
    state.hands[player].push(card)
    addLog(state, `${ownerText}发动「寰宇」，抽取了1张具有[保留]的牌。`, 'effect')
    return state
  }
  const target = state.hands[player].find((card) => card.uid === targetUid && definition(card).trigger === '保留')
  if (!target) {
    addLog(state, `${ownerText}发动「寰宇」，但没有合法的手牌目标。`, 'effect')
    return state
  }
  applyRetainEffect(state, target)
  addLog(state, `${ownerText}发动「寰宇」，额外触发了「${definition(target).name}」的[保留]。`, 'effect')
  return state
}

export function usePilgrimage(source, choice, targetUid = null) {
  if (source.phase !== 'play' || source.turn.player !== 'user') return source
  const state = clone(source)
  performPilgrimage(state, 'user', choice, targetUid)
  applySignatureAura(state)
  return state
}

export function chooseAiPilgrimage(state) {
  const signature = activeSignature(state, 'ai')
  const def = signature ? SIGNATURE_MAP[signature.id] : null
  if (state.phase !== 'play' || state.turn.player !== 'ai' || !def || def.effect !== 'cosmicPilgrimage') return null
  if (signature.chargesRemaining <= 0 || state.pilgrimageUsed.ai) return null
  const retainInHand = state.hands.ai.filter((card) => definition(card).trigger === '保留')
  const canDraw = state.hands.ai.length < HAND_LIMIT && state.decks.ai.some((card) => definition(card).trigger === '保留')
  if (!retainInHand.length && !canDraw) return null
  if (canDraw && (!retainInHand.length || drawRandom(state) < 0.5)) return { choice: 1, targetUid: null }
  return { choice: 2, targetUid: retainInHand[Math.floor(drawRandom(state) * retainInHand.length)].uid }
}

export function useAiPilgrimage(source) {
  if (source.phase !== 'play' || source.turn.player !== 'ai') return source
  const state = clone(source)
  const action = chooseAiPilgrimage(state)
  if (!action) return source
  performPilgrimage(state, 'ai', action.choice, action.targetUid)
  applySignatureAura(state)
  return state
}

function createTurn(player) {
  return { player, activeSlot: null, skippedSlots: [] }
}

export function createGame({
  userRecipe,
  aiRecipe,
  seed = randomSeed(),
  firstPlayer = null,
  userSignatures = [],
  aiSignatures = [],
  signaturePhase = false,
} = {}) {
  const rng = createSeededRandom(seed)
  const chosenFirstPlayer = ['user', 'ai'].includes(firstPlayer)
    ? firstPlayer
    : (rng.next() < 0.5 ? 'user' : 'ai')
  const userLoadout = validateSignatureLoadout(userSignatures).valid ? [...userSignatures] : []
  const aiLoadout = validateSignatureLoadout(aiSignatures).valid ? [...aiSignatures] : []
  const state = {
    seed,
    rngState: rng.currentState(),
    round: 1,
    wins: { user: 0, ai: 0 },
    firstPlayer: chosenFirstPlayer,
    phase: signaturePhase ? 'signature' : 'play',
    dimensions: randomDimensions(rng.next),
    turn: createTurn(chosenFirstPlayer),
    board: Array(6).fill(null),
    hands: { user: [], ai: [] },
    decks: {
      user: buildDeck('user', userRecipe, rng.next),
      ai: buildDeck('ai', aiRecipe, rng.next),
    },
    discards: { user: [], ai: [] },
    exiles: { user: [], ai: [], system: [] },
    removedCards: { user: [], ai: [], system: [] },
    signatureLoadouts: { user: userLoadout, ai: aiLoadout },
    signatureOptions: { user: [], ai: [] },
    signatureSelections: { user: null, ai: null },
    mounts: { user: null, ai: null },
    pilgrimageUsed: { user: false, ai: false },
    logs: [],
    revealQueue: [],
    revealIndex: 0,
    pendingScoreBoard: null,
    roundResult: null,
    gameWinner: null,
    delayedEffects: [],
    spoilsBuff: { user: null, ai: null },
    victoryBonus: null,
    chainDepth: 0,
    zoneVisibility: { opponentZones: false },
  }
  addLog(state, `第1回合由${chosenFirstPlayer === 'user' ? '你' : '对手'}先手。`, 'important')
  if (signaturePhase) {
    state.signatureOptions.user = userLoadout.length ? [] : randomSignatureChoices(state, 3)
    state.signatureOptions.ai = aiLoadout.length ? [] : randomSignatureChoices(state, 3)
    addLog(state, '双方正在秘密选择署名。')
    return state
  }
  mountSignature(state, 'user', DEFAULT_SIGNATURE_ID, { faceUp: true, trigger: false })
  mountSignature(state, 'ai', DEFAULT_SIGNATURE_ID, { faceUp: true, trigger: false })
  drawToFive(state, 'user')
  drawToFive(state, 'ai')
  addLog(state, '第一次校订开始。', 'important')
  addLog(state, `本回合维度：${state.dimensions.map((id) => DIMENSIONS.find((dim) => dim.id === id).name).join('、')}。`)
  return state
}

export function slotsFor(player, firstPlayer) {
  return player === firstPlayer ? [1, 3, 5] : [2, 4, 6]
}

export function availableSlots(state, player = state.turn.player) {
  return slotsFor(player, state.firstPlayer).filter((slot) => !state.board[slot - 1])
}

export function currentSlot(state) {
  if (state.phase !== 'play') return null
  const slots = availableSlots(state)
  if (state.turn.activeSlot && slots.includes(state.turn.activeSlot)) return state.turn.activeSlot
  return slots[0] ?? null
}

export function selectSlot(source, slot) {
  if (source.phase !== 'play' || !availableSlots(source).includes(slot)) return source
  const state = clone(source)
  state.turn.activeSlot = slot
  return state
}

export function canPlay(card, slot, round) {
  const def = definition(card)
  const levelAllowed = def.level === '隐秘'
    || (def.level === '终末' ? round >= 7 : def.level === '崩坏' ? round >= 4 : true)
  if (!levelAllowed) return false
  if (def.keywords.includes('中枢') && slot !== 1) return false
  if (def.keywords.includes('边界') && slot === 1) return false
  return true
}

function modifyStat(state, card, dim, amount, duration = 'temporary') {
  if (duration === 'permanent') {
    card.permanentStats[dim] = (card.permanentStats[dim] || 0) + amount
    return
  }
  card.tempStats[dim] = (card.tempStats[dim] || 0) + amount
}

function canTriggerReveal(def, slot) {
  if (def.trigger !== '显现') return false
  if (def.triggerVariant === '边界' && slot === 1) return false
  if (def.triggerVariant === '中枢' && slot !== 1) return false
  return true
}

function consumeRevealLimit(card, def) {
  if (def.triggerLimit == null) return true
  if (card.triggerRemaining == null) card.triggerRemaining = def.triggerLimit
  if (card.triggerRemaining <= 0) return false
  card.triggerRemaining -= 1
  return true
}

function applyAuraJudgments(state) {
  return state.board.some((card) => card?.faceUp && definition(card).trigger === '主导')
}

function applyAuraResolutions(state) {
  return state.board.some((card) => card?.faceUp && definition(card).trigger === '主导')
}

function registerDelayedEffect(state, player, kind, amount, roundsAhead = 0, source = '') {
  state.delayedEffects.push({ player, kind, amount, round: state.round + roundsAhead, source })
}

function scoreAdjustment(state, player) {
  return (state.delayedEffects || [])
    .filter((effect) => effect.player === player && effect.round === state.round)
    .reduce((sum, effect) => sum + (effect.kind === 'surge' ? effect.amount : -effect.amount), 0)
}

function revealInstance(state, slot) {
  if ((state.chainDepth || 0) >= MAX_CHAIN_DEPTH) {
    addLog(state, '连锁达到深度上限，该连锁的剩余分支中止。', 'important')
    return
  }
  const card = state.board[slot - 1]
  if (!card || card.faceUp) return
  state.chainDepth = (state.chainDepth || 0) + 1
  card.faceUp = true
  const def = definition(card)
  addLog(state, `${slot}号位「${def.name}」显现。`, 'reveal')
  applyAuraJudgments(state)
  if (canTriggerReveal(def, slot) && consumeRevealLimit(card, def)) {
    applyRevealEffect(state, slot)
  }
  applyAuraResolutions(state)
  applySignatureAura(state)
  state.chainDepth -= 1
}

function applyRevealEffect(state, slot) {
  const card = state.board[slot - 1]
  if (!card) return
  const def = definition(card)
  const player = card.owner
  const opponent = OTHER_PLAYER[player]

  switch (def.effect) {
    case 'antNest': {
      modifyStat(state, card, 'barren', -1)
      const target = slot > 1 ? state.board[slot - 2] : null
      if (target?.faceUp) {
        modifyStat(state, target, 'barren', 2)
        addLog(state, `蚁穴令${slot - 1}号位荒芜＋2。`, 'effect')
      }
      break
    }
    case 'famine': {
      let count = 0
      state.board.forEach((target, index) => {
        if (target && index !== slot - 1 && target.faceUp) {
          modifyStat(state, target, 'barren', 1)
          count += 1
        }
      })
      addLog(state, `饥馑扩散，影响${count}张明牌。`, 'effect')
      break
    }
    case 'bloom': {
      if (state.hands[opponent].length < HAND_LIMIT) {
        const copy = makeInstance('C31', opponent, true)
        copy.keywords.push('放逐')
        state.hands[opponent].push(copy)
        addLog(state, `椛在${opponent === 'user' ? '你的' : '对手的'}手牌中生成复制。`, 'effect')
      }
      break
    }
    case 'rain': {
      const drawn = drawOne(state, player)
      if (drawn) {
        modifyStat(state, drawn, 'disqualification', 2, 'temporary')
        addLog(state, `雨季令抽到的「${definition(drawn).name}」本回合失格＋2。`, 'effect')
      }
      break
    }
    case 'mirror': {
      const target = slot > 1 ? state.board[slot - 2] : null
      if (target?.faceUp) {
        const copiedStats = effectiveStats(target)
        card.stats = Object.fromEntries(DIMENSIONS.map((dim) => [dim.id, copiedStats[dim.id]]))
        card.permanentStats = {}
        card.tempStats = {}
        card.auraStats = {}
        addLog(state, `镜子复制了${slot - 1}号位的当前四维。`, 'effect')
      }
      break
    }
    case 'proliferate': {
      if (state.hands[player].length < HAND_LIMIT) {
        const copy = makeInstance('A66', player, true)
        copy.permanentStats = clone(card.permanentStats)
        copy.keywords.push('放逐')
        state.hands[player].push(copy)
        addLog(state, '增殖生成了一张具有当前永久数值变化和{放逐}的复制。', 'effect')
      }
      break
    }
    case 'militarism': {
      const count = state.board.filter((target) => target?.faceUp && target.keywords.includes('召集')).length
      modifyStat(state, card, 'calamity', count * 2)
      addLog(state, `穷兵计数场上${count}张{召集}牌，此牌厄孳＋${count * 2}。`, 'effect')
      break
    }
    case 'beacon': {
      const top = state.decks[player][0]
      if (top) {
        modifyStat(state, top, 'barren', 1, 'permanent')
        modifyStat(state, top, 'calamity', 1, 'permanent')
        for (const word of ['召集', '明牌']) {
          if (!top.keywords.includes(word)) top.keywords.push(word)
        }
        addLog(state, `烽燧点燃：牌库顶的「${definition(top).name}」荒芜、厄孳永久＋1，并获得{召集}与{明牌}。`, 'effect')
      } else {
        addLog(state, '烽燧空发：牌库为空。', 'effect')
      }
      break
    }
    case 'extortion': {
      registerDelayedEffect(state, opponent, 'overdraw', 4, 1, '勒索')
      addLog(state, '勒索生效：对手下1回合透支4。', 'effect')
      break
    }
    case 'contend': {
      if (state.wins[player] > state.wins[opponent]) {
        if (state.hands[player].length < HAND_LIMIT) {
          const generatedId = drawRandom(state) < 0.5 ? 'A43' : 'A45'
          const copy = makeInstance(generatedId, player, true)
          if (!copy.keywords.includes('衍生')) copy.keywords.push('衍生')
          state.hands[player].push(copy)
          addLog(state, `角逐生成1张「${definition(copy).name}」置入手牌。`, 'effect')
        } else {
          addLog(state, '角逐空发：手牌已满。', 'effect')
        }
      }
      break
    }
    case 'warSpoils': {
      const stats = effectiveStats(card)
      const buffStats = {}
      for (const dim of state.dimensions) buffStats[dim] = stats[dim]
      state.spoilsBuff[player] = { round: state.round, stats: buffStats }
      const detail = Object.entries(buffStats)
        .map(([dim, value]) => `${DIMENSIONS.find((item) => item.id === dim).name}＋${value}`)
        .join('、')
      addLog(state, `战利：本回合你打出的下1张牌，其当前计分维度获得加值（${detail}）。`, 'effect')
      break
    }
    case 'snailHorn': {
      for (const dim of state.dimensions) modifyStat(state, card, dim, 2)
      addLog(state, '蜗角：此牌当前计分维度＋2。', 'effect')
      break
    }
    case 'thirst': {
      for (const target of [state.firstPlayer, OTHER_PLAYER[state.firstPlayer]]) {
        for (let index = 0; index < 2; index += 1) drawOne(state, target)
      }
      registerDelayedEffect(state, player, 'overdraw', 5, 0, '渴求')
      addLog(state, '渴求：双方玩家各抽取2，你本回合透支5。', 'effect')
      break
    }
    case 'rapids': {
      if (slot === 1) {
        for (const dim of DIMENSIONS) {
          if (dim.id === 'calamity') continue
          modifyStat(state, card, dim.id, 1, 'permanent')
        }
        addLog(state, '激流（中枢）：此牌厄孳之外的维度永久＋1。', 'effect')
      } else {
        const total = Object.values(effectiveStats(card)).reduce((sum, value) => sum + value, 0)
        const candidates = state.decks[player].filter((item) => {
          const itemTotal = DIMENSIONS.reduce((sum, dim) => sum + baseStatValue(item.stats?.[dim.id]), 0)
          return itemTotal > total
        })
        if (candidates.length && state.hands[player].length < HAND_LIMIT) {
          const picked = candidates[Math.floor(drawRandom(state) * candidates.length)]
          state.decks[player].splice(state.decks[player].indexOf(picked), 1)
          state.hands[player].push(picked)
          addLog(state, `激流（边界）：抽取1张4维总值更高的牌「${definition(picked).name}」。`, 'effect')
        } else {
          addLog(state, '激流（边界）空发：没有符合条件的牌或可用手牌位。', 'effect')
        }
      }
      break
    }
    case 'fuse': {
      let targetSlot = null
      for (let index = state.board.length - 1; index >= 0; index -= 1) {
        const target = state.board[index]
        if (target && !target.faceUp) {
          targetSlot = index + 1
          break
        }
      }
      if (targetSlot) {
        addLog(state, `引线点燃，翻开场上最靠后的${targetSlot}号位暗牌。`, 'effect')
        revealInstance(state, targetSlot)
      } else {
        addLog(state, '引线空发：场上没有暗牌。', 'effect')
      }
      break
    }
    case 'duel': {
      state.victoryBonus = { round: state.round, amount: 1 }
      registerDelayedEffect(state, player, 'overdraw', 8, 0, '决斗')
      addLog(state, '决斗：本回合结算阶段取胜玩家获得的胜点＋1，你透支8。', 'effect')
      break
    }
    case 'ironCurtain': {
      for (const target of [state.firstPlayer, OTHER_PLAYER[state.firstPlayer]]) {
        drawHighestLevelCard(state, target)
      }
      break
    }
    case 'rally': {
      if (state.wins[player] > state.wins[opponent]) {
        drawOne(state, player)
        registerDelayedEffect(state, player, 'surge', 4, 0, '激励')
        addLog(state, '激励：抽取1，本回合充盈4。', 'effect')
      }
      break
    }
    case 'riot': {
      modifyStat(state, card, 'calamity', 2)
      if (effectiveStats(card).calamity > 5) {
        let count = 0
        state.board.forEach((target) => {
          if (target && target.owner === opponent && target.faceUp) {
            modifyStat(state, target, 'calamity', 2)
            count += 1
          }
        })
        addLog(state, `叛乱蔓延：对手场上${count}张明牌厄孳＋2。`, 'effect')
      } else {
        addLog(state, '叛乱：此牌厄孳＋2。', 'effect')
      }
      break
    }
    case 'seize': {
      const deck = state.decks[opponent]
      if (deck.length) {
        const index = Math.floor(drawRandom(state) * deck.length)
        const target = deck[index]
        const ownTotal = Object.values(effectiveStats(card)).reduce((sum, value) => sum + value, 0)
        const targetTotal = DIMENSIONS.reduce((sum, dim) => sum + baseStatValue(target.stats?.[dim.id]), 0)
        const receiver = ownTotal > targetTotal ? player : opponent
        if (state.hands[receiver].length < HAND_LIMIT) {
          deck.splice(index, 1)
          state.hands[receiver].push(target)
          addLog(state, `攫夺：「${definition(target).name}」被${receiver === 'user' ? '你' : '对手'}从对手牌库抽走。`, 'effect')
        } else {
          addLog(state, '攫夺空发：接收方手牌已满。', 'effect')
        }
      } else {
        addLog(state, '攫夺空发：对手牌库为空。', 'effect')
      }
      break
    }
    case 'giantRat': {
      registerDelayedEffect(state, player, 'overdraw', 10, 1, '硕鼠')
      addLog(state, '硕鼠：下1回合透支10。', 'effect')
      break
    }
    case 'gameTheory': {
      for (const target of [state.firstPlayer, OTHER_PLAYER[state.firstPlayer]]) {
        let generated = 0
        for (let index = 0; index < 3; index += 1) {
          if (state.hands[target].length >= HAND_LIMIT) break
          const stoneId = drawRandom(state) < 0.5 ? 'A72.1' : 'A72.2'
          state.hands[target].push(makeInstance(stoneId, target, true))
          generated += 1
        }
        addLog(state, `博弈：${target === 'user' ? '你' : '对手'}获得${generated}张围棋子。`, 'effect')
      }
      break
    }
    case 'gluttony': {
      const main = state.board[0]
      const mainDef = main ? definition(main) : null
      const mainHasDominion = Boolean(main?.faceUp)
        && (mainDef.trigger === '主导' || mainDef.effect === 'gameTheory')
      if (mainHasDominion) {
        addLog(state, '饕餮空发：当前主世界具有[主导]。', 'effect')
        break
      }
      state.board[slot - 1] = null
      state.board[0] = card
      if (main) {
        state.exiles[main.owner].push(main)
        addLog(state, `饕餮取代主世界：「${mainDef.name}」移除出游戏${main.faceUp ? '' : '（暗牌未翻开）'}。`, 'important')
      } else {
        addLog(state, '饕餮进入空缺的主世界。', 'important')
      }
      break
    }
    case 'faces': {
      const pool = ['barren', 'disqualification', 'calamity']
      const chosen = pool[Math.floor(drawRandom(state) * pool.length)]
      state.board.forEach((target, index) => {
        if (target && index > 0 && index !== slot - 1 && target.faceUp) {
          const targetStats = effectiveStats(target)
          target.stats.chaos = targetStats[chosen]
          target.stats[chosen] = targetStats.chaos
          target.tempStats = {}
        }
      })
      addLog(state, `千面交换里世界的混沌与${DIMENSIONS.find((dim) => dim.id === chosen).name}。`, 'effect')
      break
    }
    case 'lighthouse': {
      const target = slot < 6 ? state.board[slot] : null
      if (target && !target.faceUp) {
        addLog(state, `观测灯塔提前照亮${slot + 1}号位。`, 'effect')
        revealInstance(state, slot + 1)
      }
      break
    }
    default:
      break
  }
}

function drawHighestLevelCard(state, player) {
  if (state.hands[player].length >= HAND_LIMIT || !state.decks[player].length) return null
  const rank = (card) => {
    const index = LEVEL_ORDER.indexOf(definition(card).level)
    return index < 0 ? LEVEL_ORDER.length : index
  }
  let best = Infinity
  for (const card of state.decks[player]) best = Math.min(best, rank(card))
  const candidates = state.decks[player].filter((card) => rank(card) === best)
  const picked = candidates[Math.floor(drawRandom(state) * candidates.length)]
  state.decks[player].splice(state.decks[player].indexOf(picked), 1)
  state.hands[player].push(picked)
  addLog(state, `${player === 'user' ? '你' : '对手'}抽取了级别最高的「${definition(picked).name}」。`, 'effect')
  return picked
}

function resolveSummon(state, player) {
  const emptySlots = slotsFor(player, state.firstPlayer).filter((slot) => !state.board[slot - 1])
  if (!emptySlots.length) return
  const candidates = state.decks[player].filter((card) => card.keywords.includes('召集')
    && emptySlots.some((slot) => canPlay(card, slot, state.round)))
  if (!candidates.length) return
  const picked = candidates[Math.floor(drawRandom(state) * candidates.length)]
  const legalSlots = emptySlots.filter((slot) => canPlay(picked, slot, state.round))
  const slot = legalSlots[Math.floor(drawRandom(state) * legalSlots.length)]
  state.decks[player].splice(state.decks[player].indexOf(picked), 1)
  picked.faceUp = false
  state.board[slot - 1] = picked
  addLog(state, `${player === 'user' ? '你的' : '对手的'}「${definition(picked).name}」应召集入场，置于${slot}号位。`, 'effect')
  if (picked.keywords.includes('明牌') || (slot === 1 && !picked.keywords.includes('暗牌'))) {
    revealInstance(state, slot)
  }
}

function applySpoilsBuff(state, player, card) {
  const buff = state.spoilsBuff?.[player]
  if (!buff) return
  state.spoilsBuff[player] = null
  if (buff.round !== state.round) return
  for (const [dim, amount] of Object.entries(buff.stats)) {
    modifyStat(state, card, dim, amount, 'temporary')
  }
  addLog(state, `战利加持：「${definition(card).name}」的当前计分维度获得加值。`, 'effect')
}

function gameTheoryRewrite(state) {
  const board = state.pendingScoreBoard || state.board
  const main = board[0]
  if (!main?.faceUp || definition(main).effect !== 'gameTheory') return null
  let black = 0
  let white = 0
  board.forEach((card, index) => {
    if (index === 0 || !card || !card.faceUp) return
    if (card.cardId === 'A72.1') black += 1
    if (card.cardId === 'A72.2') white += 1
  })
  if (!black || !white || black === white) return null
  const owner = main.owner
  const winner = black > white ? owner : OTHER_PLAYER[owner]
  return { winner, black, white, owner }
}

function beginReveal(state) {
  state.phase = 'reveal'
  const normal = []
  const dark = []
  state.board.forEach((card, index) => {
    if (!card || card.faceUp) return
    if (definition(card).keywords.includes('暗牌')) dark.push(index + 1)
    else normal.push(index + 1)
  })
  state.revealQueue = [...normal, ...dark]
  state.revealIndex = 0
  addLog(state, '所有世界已放置，开始依次显现。', 'important')
}

function endCurrentPlay(state) {
  if (state.turn.player === state.firstPlayer) {
    ensureMainWorld(state)
    state.turn = createTurn(OTHER_PLAYER[state.firstPlayer])
    return
  }
  beginReveal(state)
}

export function placeCard(source, uid) {
  if (source.phase !== 'play') return source
  const state = clone(source)
  const player = state.turn.player
  const slot = currentSlot(state)
  const handIndex = state.hands[player].findIndex((card) => card.uid === uid)
  if (handIndex < 0 || !slot || !canPlay(state.hands[player][handIndex], slot, state.round)) return source
  const [card] = state.hands[player].splice(handIndex, 1)
  card.faceUp = false
  state.board[slot - 1] = card
  addLog(state, `${player === 'user' ? '你' : '对手'}将一张牌放入${slot}号位。`)
  applySpoilsBuff(state, player, card)
  if (card.keywords.includes('召集')) resolveSummon(state, player)
  if (card.keywords.includes('明牌') || (slot === 1 && !card.keywords.includes('暗牌'))) {
    revealInstance(state, slot)
  }
  applySignatureAura(state)
  if (!availableSlots(state, player).length) {
    endCurrentPlay(state)
  } else {
    state.turn.activeSlot = null
  }
  return state
}

function ensureMainWorld(state) {
  if (state.board[0]) return
  const card = makeInstance('O1000', 'system', true)
  state.board[0] = card
  addLog(state, '系统将「存在」置入空缺的1号位。', 'important')
  revealInstance(state, 1)
}

export function skipSlot(source) {
  if (source.phase !== 'play') return source
  const state = clone(source)
  const slot = currentSlot(state)
  if (!slot) return source
  addLog(state, `${state.turn.player === 'user' ? '你' : '对手'}跳过${slot}号位。`)
  if (!state.turn.skippedSlots.includes(slot)) state.turn.skippedSlots.push(slot)
  state.turn.activeSlot = null
  return state
}

export function stopTurn(source) {
  if (source.phase !== 'play') return source
  const state = clone(source)
  addLog(state, `${state.turn.player === 'user' ? '你' : '对手'}停止出牌。`)
  endCurrentPlay(state)
  return state
}

function mainStat(main, dim, rng) {
  if (!main?.faceUp) return 0
  return resolveStats(main, rng)[dim]
}

export function calculateScores(state, rng = null) {
  const randomSource = rng || (() => drawRandom(state))
  const scoringState = { ...state, board: clone(state.board) }
  applySignatureAura(scoringState)
  const main = scoringState.board[0]
  const dims = state.dimensions
  const cardStats = (card) => {
    if (!card?.faceUp) return Object.fromEntries(DIMENSIONS.map((dim) => [dim.id, 0]))
    return resolveStats(card, randomSource)
  }
  const slotValue = (slot, dim) => {
    const card = scoringState.board[slot - 1]
    return card ? cardStats(card)[dim] : 0
  }
  const firstEquations = []
  const secondEquations = []
  let firstScore = 0
  let secondScore = 0
  for (const dim of dims) {
    const dimName = DIMENSIONS.find((item) => item.id === dim).name
    const multiplier = mainStat(main, dim, randomSource)
    const firstThree = slotValue(3, dim)
    const firstFive = slotValue(5, dim)
    const secondTwo = slotValue(2, dim)
    const secondFour = slotValue(4, dim)
    const secondSix = slotValue(6, dim)
    const firstTotal = multiplier * (firstThree + firstFive)
    const secondTotal = multiplier * (secondTwo + secondFour + secondSix)
    firstEquations.push(`${dimName}：主世界${multiplier}×（3号${firstThree}＋5号${firstFive}）＝${firstTotal}`)
    secondEquations.push(`${dimName}：主世界${multiplier}×（2号${secondTwo}＋4号${secondFour}＋6号${secondSix}）＝${secondTotal}`)
    firstScore += firstTotal
    secondScore += secondTotal
  }
  const adjustmentFirst = scoreAdjustment(state, state.firstPlayer)
  const adjustmentSecond = scoreAdjustment(state, OTHER_PLAYER[state.firstPlayer])
  const adjustmentDetails = (player) => (state.delayedEffects || [])
    .filter((effect) => effect.player === player && effect.round === state.round)
    .map((effect) => `${effect.source || ''}${effect.kind === 'surge' ? '充盈' : '透支'}${effect.amount}`)
    .join('、')
  firstScore = Math.max(0, Math.floor(firstScore + adjustmentFirst))
  secondScore = Math.max(0, Math.floor(secondScore + adjustmentSecond))
  const adjustmentLines = []
  if (adjustmentFirst || adjustmentSecond) {
    adjustmentLines.push(
      `透支／充盈：先手 z=${adjustmentFirst >= 0 ? '＋' : '−'}${Math.abs(adjustmentFirst)}（${adjustmentDetails(state.firstPlayer) || '无'}）；后手 z=${adjustmentSecond >= 0 ? '＋' : '−'}${Math.abs(adjustmentSecond)}（${adjustmentDetails(OTHER_PLAYER[state.firstPlayer]) || '无'}）`,
    )
  }
  return {
    dimensions: dims,
    firstScore,
    secondScore,
    userScore: state.firstPlayer === 'user' ? firstScore : secondScore,
    aiScore: state.firstPlayer === 'ai' ? firstScore : secondScore,
    adjustments: { first: adjustmentFirst, second: adjustmentSecond },
    firstEquations,
    secondEquations,
    equationLines: [
      `先手算式：${firstEquations.join('；')}`,
      `后手算式：${secondEquations.join('；')}`,
      ...adjustmentLines,
    ],
  }
}

export function revealStep(source) {
  if (source.phase !== 'reveal') return source
  const state = clone(source)
  while (state.revealIndex < state.revealQueue.length) {
    const slot = state.revealQueue[state.revealIndex]
    state.revealIndex += 1
    const card = state.board[slot - 1]
    if (card && !card.faceUp) {
      revealInstance(state, slot)
      return state
    }
  }
  state.pendingScoreBoard = clone(state.board)
  state.phase = 'retain'
  addLog(state, '显现完成，进入弃牌与保留。', 'important')
  return state
}

function applyDiscardEffect(state, card) {
  const def = definition(card)
  if (def.trigger !== '弃置') return
  switch (def.effect) {
    case 'discardProbe':
      addLog(state, `「${def.name}」触发［弃置］。`, 'effect')
      break
    default:
      break
  }
}

function discardCard(state, card, { triggerDiscard = false, clearTemp = true } = {}) {
  const owner = card.owner
  card.faceUp = false
  if (clearTemp) {
    card.tempStats = {}
    card.tempExpiryRound = null
  }
  if (card.keywords.includes('放逐') || card.owner === 'system') {
    state.exiles[owner].push(card)
    return
  }
  if (state.discards[owner].length >= DISCARD_LIMIT) {
    state.removedCards[owner].push(card)
    addLog(state, `${owner === 'system' ? '系统' : owner === 'user' ? '你的' : '对手的'}1张牌因弃牌区已满而移出游戏。`, 'important')
    return
  }
  state.discards[owner].push(card)
  if (triggerDiscard) applyDiscardEffect(state, card)
}

export function discardHandCard(source, player, uid) {
  const state = clone(source)
  const index = state.hands[player].findIndex((card) => card.uid === uid)
  if (index < 0) return source
  const [card] = state.hands[player].splice(index, 1)
  discardCard(state, card, { triggerDiscard: true })
  return state
}

function applyRetainEffect(state, card) {
  const def = definition(card)
  if (def.trigger !== '保留') return
  switch (def.effect) {
    case 'hive':
      modifyStat(state, card, 'chaos', 1, 'permanent')
      addLog(state, `${card.owner === 'user' ? '你的' : '对手的'}蜂巢因保留而混沌永久＋1。`, 'effect')
      break
    case 'goldReserve': {
      const hand = state.hands[card.owner]
      const index = hand.indexOf(card)
      if (index >= 0) hand.splice(index, 1)
      state.removedCards[card.owner].push(card)
      const dim = DIMENSIONS[Math.floor(drawRandom(state) * DIMENSIONS.length)]
      const topCards = state.decks[card.owner].slice(0, 3)
      for (const target of topCards) modifyStat(state, target, dim.id, 2, 'permanent')
      addLog(state, `金满移除自身：牌库顶端${topCards.length}张牌的${dim.name}永久＋2。`, 'effect')
      break
    }
    default:
      break
  }
}

export function chooseAiRetain(state) {
  const hand = state.hands.ai
  if (!hand.length) return null
  return [...hand].sort((a, b) => {
    const score = (card) => {
      const def = definition(card)
      const total = Object.values(effectiveStats(card)).reduce((sum, value) => sum + value, 0)
      return total + (def.effect === 'hive' ? 12 : 0) + (def.level === '终末' && state.round >= 5 ? 8 : 0)
    }
    return score(b) - score(a)
  })[0].uid
}

function retainCard(state, player, uid) {
  const retained = state.hands[player].filter((card) => card.uid === uid)
  const discarded = state.hands[player].filter((card) => card.uid !== uid)
  discarded.forEach((card) => discardCard(state, card, { triggerDiscard: true }))
  state.hands[player] = retained
  const kept = retained[0]
  if (kept) {
    kept.faceUp = false
    applyRetainEffect(state, kept)
    if (Object.keys(kept.tempStats).length && kept.tempExpiryRound == null) {
      kept.tempExpiryRound = state.round + 1
    }
  }
}

function clearExpiredTemporaryStats(state) {
  for (const player of ['user', 'ai']) {
    for (const card of state.hands[player]) {
      if (card.tempExpiryRound === state.round) {
        card.tempStats = {}
        card.tempExpiryRound = null
      }
    }
  }
}

function applyGameEnd(state) {
  const { user, ai } = state.wins
  let winner = null
  if (user >= 5 || ai >= 5) {
    if (user !== ai) winner = user > ai ? 'user' : 'ai'
  }
  if (!winner && state.round >= MAX_ROUNDS) {
    winner = user === ai ? 'draw' : (user > ai ? 'user' : 'ai')
  }
  if (winner) {
    state.gameWinner = winner
    state.phase = 'gameOver'
    return
  }
  state.phase = 'roundEnd'
}

function applyVictorySignature(state, winner) {
  if (winner === 'tie') return
  const signature = activeSignature(state, winner)
  const def = signature ? SIGNATURE_MAP[signature.id] : null
  if (!def || def.trigger !== '取胜' || def.effect !== 'warVictory') return
  const targets = shuffle(state.decks[winner], () => drawRandom(state)).slice(0, Math.min(4, state.decks[winner].length))
  for (const card of targets) {
    modifyStat(state, card, 'barren', 1, 'permanent')
    modifyStat(state, card, 'calamity', 1, 'permanent')
  }
  addLog(state, `${winner === 'user' ? '你的' : '对手的'}「战争」令牌库中${targets.length}张牌荒芜、厄孳永久＋1。`, 'effect')
}

export function completeRound(source, userRetainUid = null, aiRetainUid = null) {
  if (source.phase !== 'retain') return source
  const state = clone(source)
  state.pendingScoreBoard ||= clone(state.board)
  const scoringState = { ...state, board: clone(state.pendingScoreBoard) }

  state.board.forEach((card) => {
    if (card) discardCard(state, card, { triggerDiscard: false })
  })
  state.board = Array(6).fill(null)

  const players = [state.firstPlayer, OTHER_PLAYER[state.firstPlayer]]
  const retainDecisions = {
    user: userRetainUid,
    ai: aiRetainUid || chooseAiRetain(state),
  }
  for (const player of players) {
    retainCard(state, player, retainDecisions[player])
  }

  const result = calculateScores(scoringState, () => drawRandom(state))
  const rewrite = gameTheoryRewrite(scoringState)
  let winner
  if (rewrite) {
    winner = rewrite.winner
    addLog(state, `博弈改写取胜条件：里世界执黑${rewrite.black}／执白${rewrite.white}，${winner === 'user' ? '你' : '对手'}取胜。`, 'important')
  } else {
    winner = result.firstScore === result.secondScore
      ? 'tie'
      : result.firstScore > result.secondScore ? state.firstPlayer : OTHER_PLAYER[state.firstPlayer]
  }
  const bonus = winner !== 'tie' && state.victoryBonus?.round === state.round ? state.victoryBonus.amount : 0
  if (winner === 'tie') {
    addLog(state, '双方同分，均未获得胜点。', 'score')
  } else {
    state.wins[winner] += 1 + bonus
    if (bonus) addLog(state, `决斗生效：${winner === 'user' ? '你' : '对手'}本回合共获得${1 + bonus}个胜点。`, 'important')
    applyVictorySignature(state, winner)
  }
  state.roundResult = { ...result, winner, rewrite, victoryPoints: winner === 'tie' ? 0 : 1 + bonus }
  state.pendingScoreBoard = null
  state.delayedEffects = (state.delayedEffects || []).filter((effect) => effect.round > state.round)
  if (state.victoryBonus?.round === state.round) state.victoryBonus = null
  clearExpiredTemporaryStats(state)
  for (const line of result.equationLines) addLog(state, line, 'score')
  addLog(state, `计分完成：你 ${result.userScore}／对手 ${result.aiScore}。`, 'important')
  applyGameEnd(state)
  return state
}

export function beginNextRound(source) {
  if (source.phase !== 'roundEnd') return source
  const state = clone(source)
  state.round += 1
  state.firstPlayer = OTHER_PLAYER[state.firstPlayer]
  state.turn = createTurn(state.firstPlayer)
  state.board = Array(6).fill(null)
  state.dimensions = randomDimensions(() => drawRandom(state))
  state.phase = 'play'
  state.roundResult = null
  state.revealQueue = []
  state.revealIndex = 0
  state.pendingScoreBoard = null
  state.pilgrimageUsed = { user: false, ai: false }
  state.spoilsBuff = { user: null, ai: null }
  state.chainDepth = 0
  applySignatureAura(state)
  drawToFive(state, 'user')
  drawToFive(state, 'ai')
  addLog(state, `第${state.round}回合开始，${state.firstPlayer === 'user' ? '你' : '对手'}先手。`, 'important')
  addLog(state, `本回合维度：${state.dimensions.map((id) => DIMENSIONS.find((dim) => dim.id === id).name).join('、')}。`)
  return state
}

export function chooseAiCard(state) {
  const slot = currentSlot(state)
  if (!slot) return null
  const legal = state.hands.ai.filter((card) => canPlay(card, slot, state.round))
  if (!legal.length) return null
  const score = (card) => {
    const def = definition(card)
    const stats = effectiveStats(card)
    const dimScore = state.dimensions.reduce((sum, dim) => sum + stats[dim], 0)
    let bonus = 0
    if (slot === 1) {
      const handPotential = state.hands.ai.reduce((sum, item) => {
        if (item.uid === card.uid) return sum
        const values = effectiveStats(item)
        return sum + state.dimensions.reduce((total, dim) => total + values[dim], 0)
      }, 0)
      bonus += dimScore * Math.min(2, handPotential / 20)
    } else {
      if (def.effect === 'mirror') {
        const previous = state.board[slot - 2]
        if (previous?.faceUp) bonus += state.dimensions.reduce((sum, dim) => sum + effectiveStats(previous)[dim], 0)
      }
      if (['famine', 'proliferate', 'faces', 'bloom'].includes(def.effect)) bonus += 2
    }
    return dimScore + bonus
  }
  return [...legal].sort((a, b) => score(b) - score(a))[0].uid
}

export function phaseName(state) {
  return {
    signature: '署名选择', play: '出牌阶段', reveal: '拼点阶段', retain: '弃牌与保留', roundEnd: '结算完成', gameOver: '校订结束',
  }[state.phase] || state.phase
}

export function isTerminal(state) {
  return state.phase === 'gameOver'
}

export function getWinner(state) {
  return isTerminal(state) ? state.gameWinner : null
}

export function sortCardsForDisplay(cards) {
  return [...cards].sort((a, b) => {
    const levelDifference = (zoneDisplayRank[definition(a).level] ?? 99) - (zoneDisplayRank[definition(b).level] ?? 99)
    if (levelDifference) return levelDifference
    const idComparison = String(definition(a).id).localeCompare(String(definition(b).id), 'zh-CN')
    if (idComparison) return idComparison
    return String(a.uid).localeCompare(String(b.uid))
  })
}
