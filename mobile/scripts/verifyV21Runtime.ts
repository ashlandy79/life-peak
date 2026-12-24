// mobile/scripts/verifyV21Runtime.ts
// 直接运行真实 Service 代码（内存版 AsyncStorage 替身），验证全部 V2.1 核心业务不变量
import assert from 'node:assert/strict';
import Module from 'node:module';

// 1. 注入轻量内存 AsyncStorage & 静态图片/RN 兼容替身（仅用于 Node 逻辑单测）
const memStore = new Map<string, string>();
const mockAsyncStorage = {
  getItem: async (k: string) => (memStore.has(k) ? memStore.get(k)! : null),
  setItem: async (k: string, v: string) => {
    memStore.set(k, String(v));
  },
  removeItem: async (k: string) => {
    memStore.delete(k);
  },
  clear: async () => {
    memStore.clear();
  },
};

const origLoad = (Module as any)._load;
(Module as any)._load = function (request: string, parent: any, isMain: boolean) {
  if (request === '@react-native-async-storage/async-storage') {
    return { __esModule: true, default: mockAsyncStorage };
  }
  if (request === 'react-native') {
    return {
      Platform: { OS: 'web' },
      Image: { resolveAssetSource: () => ({ uri: '/mock.png' }) },
    };
  }
  if (request === 'qrcode') {
    return { __esModule: true, default: { create: () => ({ modules: { size: 1, get: () => false } }) } };
  }
  if (/\.(png|jpg|jpeg|webp|gif)$/i.test(request)) {
    return { uri: request };
  }
  return origLoad.apply(this, arguments);
};

async function runTests() {
  const { CardRepository } = await import('../src/services/CardRepository');
  const { PackRepository } = await import('../src/services/PackRepository');
  const { DrawService } = await import('../src/services/DrawService');
  const { CollectionRepository } = await import('../src/services/CollectionRepository');
  const { MemoryRepository } = await import('../src/services/MemoryRepository');
  const { AnalyticsService } = await import('../src/services/AnalyticsService');
  const { MoodService } = await import('../src/services/MoodService');
  const { createCardShareRecord } = await import('../src/utils/shareCodec');

  console.log('=== LIFE PACK V2.1 运行时核心业务不变量测试 ===');

  // Test 1: 零假卡纯净起航 + 24 张审核通过真实卡
  const initialInstances = await CollectionRepository.getUserCardInstances();
  assert.equal(initialInstances.length, 0, '新用户初始实例必须为 0（零假数据）');
  const drawableCards = await CardRepository.getDrawableCards();
  assert.equal(drawableCards.length, 24, '可抽取真实审核卡池应为 24 张');
  const allSeries = await CardRepository.getAllSeries();
  assert.equal(allSeries.length, 4, '应有 4 个 6 张主题系列');
  console.log('  [PASS] 1. 新用户零假卡起航 & 24 张审核卡/4 大系列加载正确');

  // Test 2: 严格每日一抽 + 幂等落盘
  assert.equal(await PackRepository.canDrawToday(), true);
  const firstDraw = await DrawService.drawDailyCard();
  assert.equal(firstDraw.alreadyDrawnToday, false);
  assert.match(firstDraw.instance.instanceId, /^LPI-\d{8}-[A-Z0-9]+$/);
  await DrawService.commitDraw(firstDraw.pack.id, firstDraw.instance, firstDraw.idempotencyKey);
  // 重复幂等提交同一 key 不产生重复实例
  await DrawService.commitDraw(firstDraw.pack.id, firstDraw.instance, firstDraw.idempotencyKey);
  const afterCommit = await CollectionRepository.getUserCardInstances();
  assert.equal(afterCommit.length, 1, '幂等提交不得产生重复实例');
  assert.equal(await PackRepository.canDrawToday(), false, '当日抽完后必须锁定每日一抽');

  const secondDraw = await DrawService.drawDailyCard();
  assert.equal(secondDraw.alreadyDrawnToday, true, '当日第二次抽卡必须返回 alreadyDrawnToday=true');
  assert.equal(secondDraw.instance.instanceId, firstDraw.instance.instanceId, '必须返回今日已抽实例');
  console.log('  [PASS] 2. 严格每日一抽锁 & 中心化唯一 ID (LPI-YYYYMMDD-XXXXXX) & 幂等落盘');

  // Test 3: 完整四状态流转 SEALED -> ACTIVE -> UNLOCKED_MEMORY -> COLLECTED + 可选记忆解耦
  const instId = firstDraw.instance.instanceId;
  const accepted = await CollectionRepository.acceptTask(instId);
  assert.equal(accepted?.status, 'ACTIVE');
  const unlocked = await CollectionRepository.unlockMemory(instId);
  assert.equal(unlocked?.status, 'UNLOCKED_MEMORY');
  const collected = await CollectionRepository.collectInstance(instId, {
    memoryText: '这是一段私密测试感受',
    locationText: '楼下便利店',
  });
  assert.equal(collected?.status, 'COLLECTED');
  assert.equal(collected?.personalSerialNumber, 1);

  const savedMem = await MemoryRepository.getMemoryByInstanceId(instId);
  assert.equal(savedMem?.text, '这是一段私密测试感受');
  assert.equal(savedMem?.locationText, '楼下便利店');
  const exportedJson = await MemoryRepository.exportMemoriesJson();
  assert.ok(exportedJson.includes('这是一段私密测试感受'), '一键导出 JSON 应包含用户记忆');

  // 删除记忆后，藏卡与编号完好无损
  await MemoryRepository.deleteMemory(instId);
  assert.equal(await MemoryRepository.getMemoryByInstanceId(instId), undefined);
  const stillCollected = await CollectionRepository.getInstanceById(instId);
  assert.equal(stillCollected?.status, 'COLLECTED');
  assert.equal(stillCollected?.personalSerialNumber, 1);
  console.log('  [PASS] 3. 四状态生命周期流转、记忆解耦删除保卡与 JSON 一键导出');

  // Test 4: 零记忆也可正常收藏 + 无惩罚 SKIPPED
  const extraCard = drawableCards.find((c) => c.id !== firstDraw.card.id)!;
  const zeroMemInst = await CollectionRepository.addInstance({
    instanceId: 'LPI-20261218-TEST02',
    cardId: extraCard.id,
    cardVersion: 1,
    status: 'SEALED',
    obtainedAt: new Date().toISOString(),
    drawnAt: new Date().toISOString(),
  });
  const skipped = await CollectionRepository.skipTask(zeroMemInst.instanceId);
  assert.equal(skipped?.status, 'SKIPPED');
  const collectedNoMem = await CollectionRepository.collectInstance(zeroMemInst.instanceId);
  assert.equal(collectedNoMem?.status, 'COLLECTED');
  assert.equal(await MemoryRepository.getMemoryByInstanceId(zeroMemInst.instanceId), undefined);
  console.log('  [PASS] 4. 无惩罚跳过 (SKIPPED) 与零记忆干净留白收藏');

  // Test 5: 集齐 SERIES 01 全部 6 张卡自动解锁 3D 蓝莓手办奖励
  await CollectionRepository.resetProgression();
  const s1 = allSeries.find((s) => s.id === 'series-01-lanmei')!;
  assert.equal(s1.cardIds.length, 6);
  for (let i = 0; i < s1.cardIds.length; i++) {
    const cid = s1.cardIds[i];
    const id = `LPI-20261219-S1000${i}`;
    await CollectionRepository.addInstance({
      instanceId: id,
      cardId: cid,
      cardVersion: 1,
      status: 'SEALED',
      obtainedAt: new Date().toISOString(),
      drawnAt: new Date().toISOString(),
    });
    await CollectionRepository.collectInstance(id);
  }
  const newlyUnlocked = CollectionRepository.consumeNewlyUnlockedSeries();
  assert.equal(newlyUnlocked?.id, 'series-01-lanmei', '集齐 6 张必须触发 SERIES 01 3D 奖励解锁');
  const progress = await CollectionRepository.getSeriesProgressList(allSeries);
  const s1Prog = progress.find((p) => p.series.id === 'series-01-lanmei')!;
  assert.equal(s1Prog.collectedCount, 6);
  assert.equal(s1Prog.isUnlocked3D, true);
  console.log('  [PASS] 5. 集齐 6 张系列自动解锁 3D 潮玩手办奖励');

  // Test 6: 隐私防线（AnalyticsService 严格剔除敏感键 + Share 默认不带私密笔记）
  const evt = await AnalyticsService.track('memory_saved', {
    cardId: firstDraw.card.id,
    memoryStatus: 'TEXT_ONLY',
    memoryText: '绝不能出现在埋点中的私密内容',
    photoUri: 'data:image/jpeg;base64,SECRET',
    gps: '31.23,121.47',
  });
  assert.equal((evt.props as any).memoryText, undefined);
  assert.equal((evt.props as any).photoUri, undefined);
  assert.equal((evt.props as any).gps, undefined);
  assert.equal(evt.props.cardId, firstDraw.card.id);

  const shareDefault = await createCardShareRecord({
    card: firstDraw.card,
    includePersonalNote: false,
    personalNote: '我的私密心情',
    recordDate: '2026.12.19',
  });
  assert.equal(shareDefault.snapshot.sharedNote, '');
  assert.ok(!shareDefault.shareUrl.includes('n='), '默认分享链接绝不可附带私密笔记参数');

  const shareOptIn = await createCardShareRecord({
    card: firstDraw.card,
    includePersonalNote: true,
    personalNote: '我主动愿意分享的话',
    recordDate: '2026.12.19',
  });
  assert.equal(shareOptIn.snapshot.sharedNote, '我主动愿意分享的话');
  assert.ok(shareOptIn.shareUrl.includes('n='), '显式开启后才允许写入分享链接');
  console.log('  [PASS] 6. 埋点白名单零隐私泄露 & 分享链接默认隐藏个人记忆');

  // Test 7: 「灵」心情状态持久化与按心情盲盒池抽卡
  await MoodService.resetForTest();
  await CollectionRepository.resetProgression();
  DrawService.resetSessionGuardsForTest();
  const savedBright = await MoodService.setTodayMood('bright', 2);
  assert.equal(savedBright.moodId, 'bright');
  assert.equal(savedBright.intensity, 2);
  const brightDraw = await DrawService.drawDailyCard(undefined, { moodId: 'bright', intensity: 2 });
  assert.equal(brightDraw.alreadyDrawnToday, false);
  assert.ok(
    ['food', 'social', 'travel'].includes(brightDraw.card.eventCategory) ||
      brightDraw.card.editionType === 'seasonal',
    `元气心情应从烟火/社交/出行或时节限定池抽取，实际: ${brightDraw.card.eventCategory}`
  );
  console.log('  [PASS] 7. 「灵」心情持久化与按情绪调频盲盒卡池抽取');

  console.log('\n全部 7 组 V3.0 核心业务运行时不变量测试 100% 通过！');
}

runTests().catch((err) => {
  console.error('RUNTIME TEST FAILED:', err);
  process.exit(1);
});
