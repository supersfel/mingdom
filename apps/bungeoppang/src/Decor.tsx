import { shopLook } from './game/look.ts';

/** Lights, a sign and an awning along the top of the stall. Only looks; never catches a tap. */
export function Decor({ sign }: { sign: number }) {
  const look = shopLook(sign);
  return (
    <div className="decor" aria-hidden>
      {look.lights && <div className="decor__lights" />}
      {look.awning && (
        <>
          <div className="decor__awning" />
          <div className="decor__lights decor__lights--low" />
        </>
      )}
      {look.sign && (
        <div className={`decor__sign decor__sign--${look.sign.kind}`}>{look.sign.text}</div>
      )}
    </div>
  );
}
