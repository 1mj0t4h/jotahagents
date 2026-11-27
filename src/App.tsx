import { useStore } from "./state/store";
import { Chat } from "./ui/Chat";
import { Panel } from "./ui/Panel";
import { Sidebar } from "./ui/Sidebar";

export function App() {
  const panelOpen = useStore((s) => s.ui.panelOpen);
  const mobileView = useStore((s) => s.ui.mobileView);
  return (
    <div className={`app ${panelOpen ? "with-panel" : ""} mobile-${mobileView}`}>
      <Sidebar />
      <Chat />
      {panelOpen && <Panel />}
    </div>
  );
}
