export interface IpBehindTheScenesNote {
  ipId: 'lanmei' | 'yunmeng' | 'molo' | 'shuidi';
  name: string;
  quote: string;
}

export interface PlayerLetterConfig {
  version: string;
  title: string;
  dateText: string;
  greeting: string;
  changelog: string[];
  ipNotes: IpBehindTheScenesNote[];
  signOff: string;
  socialAccounts: {
    xiaohongshuName: string;
    xiaohongshuId: string;
    bilibiliName: string;
    bilibiliUrl: string;
  };
}

export const PLAYER_LETTER: PlayerLetterConfig = {
  version: 'V2.1',
  title: '致认真生活的你',
  dateText: '2026.12 · LIFE PACK',
  greeting:
    '我们不想再做一个催你自律、算你连续签到的效率工具。LIFE PACK 只想在你无聊或有点疲惫的时候，递上一包未知的小卡片——做好今天这一件小事就好。',
  changelog: [
    '彻底移除了等级阶梯与经验值：每一天抽到的卡片没有高低贵贱，只有不同事件类型的实体材质卡面，以及随自然时节出现的「时节限定卡」。',
    '严守「每日一抽」节奏：不卖抽卡次数、不设连抽刷新，如果今天没精力，直接用卡内低电量平替或无惩罚跳过，明天再开启新的未知。',
    '所有卡片统一享受 2.5D 分层视差，集齐任意 6 张主题系列即可解锁专属 3D 潮玩手办展台。',
    '所有记忆文字与照片默认严格私密，不记录也可以完整收藏；随时可编辑、删除或一键导出。',
  ],
  ipNotes: [
    {
      ipId: 'lanmei',
      name: '蓝莓',
      quote: '“不必每天都很优秀。挑一件顺眼的小事认真做完，就已经赢过大多数纠结了。”',
    },
    {
      ipId: 'yunmeng',
      name: '云梦',
      quote: '“没说出口的小情绪，先寄给今晚的月亮和卡片背面吧。”',
    },
    {
      ipId: 'molo',
      name: '蘑乐',
      quote: '“去吃一口热乎的、尝一瓶奇怪的饮料，普通日子也能变成小节日！”',
    },
    {
      ipId: 'shuidi',
      name: '水滴',
      quote: '“雨停了再出发也没关系，空白的日子同样值得被温柔对待。”',
    },
  ],
  signOff: '—— LIFE PACK 团队 · 做好一件事就好',
  socialAccounts: {
    xiaohongshuName: 'LIFE PACK 生活卡包',
    xiaohongshuId: 'LIFEPACK_STUDIO',
    bilibiliName: 'LIFE PACK 官方号',
    bilibiliUrl: 'https://space.bilibili.com/lifepack_official',
  },
};
