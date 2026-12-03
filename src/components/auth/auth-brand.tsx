import { CheckOutlined } from '@ant-design/icons'
import { CompassMark } from '@/components/brand/compass-mark'
import { DoveFlock } from '@/components/brand/dove-flock'
import { APP_NAME, APP_SLOGAN } from '@/lib/constants'

export function AuthBrand() {
  return (
    <section className="auth-brand">
      <DoveFlock />

      <div className="auth-brand__logo">
        <span className="auth-brand__mark">
          <CompassMark size={104} variant="gold" animated />
        </span>
        <span className="auth-brand__brandtext">
          <span className="auth-brand__name-row">
            <span className="auth-brand__name">{APP_NAME}</span>
            <span className="auth-brand__slogan">{APP_SLOGAN}</span>
          </span>
          <span className="auth-brand__en">JOB COMPASS</span>
        </span>
      </div>

      <h1 className="auth-brand__title">
        <span className="auth-brand__accent">海投</span>上百家，
        <br />
        你的<span className="auth-brand__accent">求职进度</span>是不是也“<span className="auth-brand__accent">迷路</span>”了？
      </h1>
      <p className="auth-brand__subtitle">
        求职罗盘，把散落在各个平台和邮箱里的求职拼图，拼成一张通往 Offer 的清晰地图。
        我们可以帮你管理所有投递进度，AI 自动识别面试邀请，为你量身定制专属押题库。
      </p>
      <div className="auth-brand__points">
        <span className="auth-brand__point">
          <i className="auth-brand__point-icon" aria-hidden>
            <CheckOutlined />
          </i>
          <span>投递进度按阶段排开，不用回头翻表格和聊天记录</span>
        </span>
        <span className="auth-brand__point">
          <i className="auth-brand__point-icon" aria-hidden>
            <CheckOutlined />
          </i>
          <span>面试邮件直接粘贴，时间、轮次和会议链接自动整理</span>
        </span>
        <span className="auth-brand__point">
          <i className="auth-brand__point-icon" aria-hidden>
            <CheckOutlined />
          </i>
          <span>每轮面试单独记录，日历提前提醒，避免时间冲突</span>
        </span>
      </div>
    </section>
  )
}