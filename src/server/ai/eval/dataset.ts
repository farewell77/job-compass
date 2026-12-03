import type { EmailType, ParseEmailResult } from '../../../types'

export interface EvalApplication {
  companyName: string
  jobTitle: string
  jdText: string
}

export interface EvalEmail {
  id: string
  subject: string
  body: string
  expected: Omit<ParseEmailResult, 'confidence' | 'fallback'>
}

export const EVAL_APPLICATIONS: EvalApplication[] = [
  {
    companyName: '腾讯',
    jobTitle: '后端开发工程师',
    jdText:
      '负责后端服务设计与开发。要求熟悉 Java 或 Go，掌握 Spring Boot、MySQL、Redis，了解微服务与消息队列，具备高并发场景下的排障能力。',
  },
  {
    companyName: '字节跳动',
    jobTitle: '前端开发工程师',
    jdText:
      '负责 Web 前端研发。要求熟练掌握 React、TypeScript、CSS，理解浏览器渲染原理，具备性能优化与组件库建设经验。',
  },
  {
    companyName: '美团',
    jobTitle: '数据分析师',
    jdText:
      '负责业务数据分析与指标体系搭建。要求熟练使用 SQL、Python，掌握漏斗分析、留存分析等常用方法，能将分析结论转化为业务建议。',
  },
]

export const EVAL_EMAILS: EvalEmail[] = [
  {
    id: 'E01',
    subject: '腾讯面试邀请｜后端开发工程师一面',
    body: `演示用户同学，您好：
感谢您投递腾讯后端开发工程师岗位。现邀请您参加一面（技术面）。
面试时间：2026年11月15日 14:00
面试形式：线上视频面试
会议链接：https://meeting.tencent.com/dm/abc123
请提前 10 分钟进入会议调试设备。
腾讯招聘团队
-----原始邮件-----
此前的投递确认邮件内容略。`,
    expected: {
      type: '面试通知',
      companyName: '腾讯',
      jobTitle: '后端开发工程师',
      round: 1,
      roundLabel: '一面',
      scheduledAt: '2026-11-15T14:00:00+08:00',
      format: '线上',
      location: 'https://meeting.tencent.com/dm/abc123',
    },
  },
  {
    id: 'E02',
    subject: '字节跳动二面通知｜前端开发工程师',
    body: `您好，您已通过字节跳动前端开发工程师一面。
现邀请您参加二面，安排如下：
面试时间：2026年11月16日 10:30
面试形式：现场面试
面试地点：北京市海淀区知春路甲48号字节跳动大厦
请携带身份证件并提前 15 分钟到达前台。
字节跳动招聘团队`,
    expected: {
      type: '面试通知',
      companyName: '字节跳动',
      jobTitle: '前端开发工程师',
      round: 2,
      roundLabel: '二面',
      scheduledAt: '2026-11-16T10:30:00+08:00',
      format: '线下',
      location: '北京市海淀区知春路甲48号字节跳动大厦',
    },
  },
  {
    id: 'E03',
    subject: '美团 HR 面邀约｜数据分析师',
    body: `同学你好：
美团数据分析师岗位的 HR 面安排如下。
时间：2026年11月17日 15:00
形式：视频面试
链接：https://meeting.meituan.com/hr
请准时参加，如有冲突请提前告知。
美团校招组`,
    expected: {
      type: '面试通知',
      companyName: '美团',
      jobTitle: '数据分析师',
      round: null,
      roundLabel: 'HR面',
      scheduledAt: '2026-11-17T15:00:00+08:00',
      format: '线上',
      location: 'https://meeting.meituan.com/hr',
    },
  },
  {
    id: 'E04',
    subject: '华为 2026 校招在线笔试通知',
    body: `同学您好：
华为技术有限公司邀请您参加 2026 校招后端开发工程师在线笔试。
考试时间：2026年11月18日 19:00
考试形式：线上机考
考试链接：https://exam.huawei.com/xyz
考试时长 120 分钟，请提前登录系统完成设备检测。
华为招聘`,
    expected: {
      type: '笔试通知',
      companyName: '华为技术有限公司',
      jobTitle: '后端开发工程师',
      round: null,
      roundLabel: '笔试',
      scheduledAt: '2026-11-18T19:00:00+08:00',
      format: '线上',
      location: 'https://exam.huawei.com/xyz',
    },
  },
  {
    id: 'E05',
    subject: '阿里巴巴笔试安排｜Java 开发工程师',
    body: `您好：
您已进入阿里巴巴 Java开发工程师 岗位笔试环节。
笔试时间：2026年11月19日 09:30
笔试形式：线上
笔试入口：https://exam.alibaba.com/job/123
请在开考前 20 分钟进入系统，逾期视为放弃。
阿里巴巴招聘团队`,
    expected: {
      type: '笔试通知',
      companyName: '阿里巴巴',
      jobTitle: 'Java 开发工程师',
      round: null,
      roundLabel: '笔试',
      scheduledAt: '2026-11-19T09:30:00+08:00',
      format: '线上',
      location: 'https://exam.alibaba.com/job/123',
    },
  },
  {
    id: 'E06',
    subject: '关于京东后端开发工程师岗位的面试结果',
    body: `演示用户同学：
您好。经过综合评估，很遗憾您未能通过京东后端开发工程师岗位的本次面试。
感谢您对京东校招的关注，祝您求职顺利。
京东招聘团队`,
    expected: {
      type: '拒信',
      companyName: '京东',
      jobTitle: '后端开发工程师',
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
    },
  },
  {
    id: 'E07',
    subject: '百度校招投递反馈',
    body: `同学您好：
感谢您投递百度 2026 校园招聘。经评估，该岗位暂不考虑您的申请。
您的简历已进入人才库，后续有合适岗位会再联系您。
百度校园招聘`,
    expected: {
      type: '拒信',
      companyName: '百度',
      jobTitle: null,
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
    },
  },
  {
    id: 'E08',
    subject: '小米录用意向书｜后端开发工程师',
    body: `演示用户同学：
恭喜您通过小米后端开发工程师岗位全部面试，我们正式向您发放录用意向书。
请于三个工作日内回复确认，逾期视为放弃。
感谢您对小米的认可，期待您的加入。
小米人力资源部`,
    expected: {
      type: 'Offer通知',
      companyName: '小米',
      jobTitle: '后端开发工程师',
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
    },
  },
  {
    id: 'E09',
    subject: '蔚来 Offer｜前端开发工程师',
    body: `您好：
很高兴通知您，蔚来已向您发放前端开发工程师岗位的 offer。
欢迎加入蔚来，后续入职材料将由 HR 单独联系您。
蔚来招聘团队`,
    expected: {
      type: 'Offer通知',
      companyName: '蔚来',
      jobTitle: '前端开发工程师',
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
    },
  },
  {
    id: 'E10',
    subject: '校园职业规划讲座通知',
    body: `各位同学：
本周五晚 19:00 在图书馆报告厅举办职业规划讲座，欢迎参加。
讲座内容包含简历撰写与求职礼仪，可领取资料一份。`,
    expected: {
      type: '无法识别',
      companyName: null,
      jobTitle: null,
      round: null,
      roundLabel: null,
      scheduledAt: null,
      format: null,
      location: null,
    },
  },
]

export const EMAIL_TYPE_COVERAGE: EmailType[] = [
  '面试通知',
  '笔试通知',
  '拒信',
  'Offer通知',
  '无法识别',
]