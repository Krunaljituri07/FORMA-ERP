import backdropDark from "../assets/backdrop-dark.jpg";
import backdropLight from "../assets/backdrop-light.jpg";

export function Backdrop() {
  return (
    <div className="ardena-backdrop" aria-hidden="true">
      <img src={backdropDark} alt="" className="ardena-bg-img ardena-bg-dark" />
      <img src={backdropLight} alt="" className="ardena-bg-img ardena-bg-light" />
    </div>
  );
}
