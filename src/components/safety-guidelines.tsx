import Image from "next/image";
import { Icon } from "@/components/icon";
import { safety } from "@/lib/safety";

/** Conduct and safety notes. Static content: no client JS. */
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
          {safety.groups.map(group => (
            <li className="safety-card" data-emphasis={group.emphasis ? "true" : undefined} key={group.id} data-reveal>
              <span className="safety-icon" aria-hidden="true"><Icon name={group.icon} size={22} /></span>
              <h3>{group.title}</h3>
              <ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul>
            </li>
          ))}
        </ul>
        <p className="safety-closing" data-reveal><Icon name="spark" size={16} /><span>{safety.closing}</span></p>
      </div>
    </section>
  );
}
