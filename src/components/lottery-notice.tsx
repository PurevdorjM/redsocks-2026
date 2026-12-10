import { Icon } from "@/components/icon";
import { lottery } from "@/lib/lottery";

/** Raffle notice shown as a ticket. Static content: no client JS. */
export function LotteryNotice() {
  return (
    <section className="lottery-section" id="lottery" aria-labelledby="lottery-title">
      <div className="section">
        <div className="section-heading" data-reveal>
          <div><p className="eyebrow">05 / Сугалаа</p><h2 id="lottery-title">Сугалаанд<br /><em>оролцогчдын анхааралд.</em></h2></div>
          <p className="section-description">{lottery.lead}</p>
        </div>
        <div className="lottery-ticket" data-reveal>
          <div className="lottery-stub">
            <span className="lottery-icon" aria-hidden="true"><Icon name="gift" size={28} /></span>
            <p className="lottery-time"><time>{lottery.from}</time><span>–</span><time>{lottery.to}</time></p>
            <p className="lottery-handout">{lottery.handout}</p>
          </div>
          <div className="lottery-rules">
            <h3>Анхаарах зүйлс</h3>
            <ul>{lottery.rules.map(rule => <li key={rule}><Icon name="check" size={16} /><span>{rule}</span></li>)}</ul>
          </div>
        </div>
        <p className="lottery-closing" data-reveal><Icon name="spark" size={16} /><span>{lottery.closing}</span></p>
      </div>
    </section>
  );
}
