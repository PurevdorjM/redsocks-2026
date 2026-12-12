import Image from "next/image";
import { Icon } from "@/components/icon";
import { SafetyCard } from "@/components/safety-card";
import { safety } from "@/lib/safety";

/** Conduct and safety notes. Static content; each card is a small client island so it can fold on phones. */
export function SafetyGuidelines() {
  return (
    <section className="safety-section" id="safety" aria-labelledby="safety-title">
      <Image className="safety-deco" src="/images/deco/ornament-silver.webp" alt="" width={300} height={202} sizes="64px" />
      <div className="section">
        <div className="section-heading" data-reveal>
          <div><p className="eyebrow">06 / Баярын дэг журам</p><h2 id="safety-title">Баяраа аюулгүй,<br /><em>дурсамж дүүрэн өнгөрүүлцгээе!</em></h2></div>
          <p className="section-description">{safety.lead}</p>
        </div>
        <ul className="safety-grid">
          {safety.groups.map(group => <SafetyCard key={group.id} group={group} />)}
        </ul>
        <p className="safety-closing" data-reveal><Icon name="spark" size={16} /><span>{safety.closing}</span></p>
      </div>
    </section>
  );
}
