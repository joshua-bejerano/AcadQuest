import {Clay} from "../components/Discovery";
import { Brand } from "./Navigation";

export function Loading({ label = "Loading your workspace" }: { label?: string }) {
  return (
    <main className="loadingScreen" role="status" aria-live="polite">
      <div className="loadingContent">
        {location.pathname==="/"?<Brand/>:<Clay name="books"/>}
        <Loader/>
        <p>{label}</p>
      </div>
    </main>
  );
}

export function Loader(){return <span className="cogniPulse" aria-hidden="true"><i/><i/><i/></span>}
