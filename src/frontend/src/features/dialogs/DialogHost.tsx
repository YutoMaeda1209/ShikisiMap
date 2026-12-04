import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import Snackbar from "@mui/material/Snackbar";
import { useEffect, useState } from "react";
import AccountDialog, { LocalImportSection } from "../auth/AccountDialog";
import { useAuth } from "../auth/authContext";
import { useMapData } from "../spots/mapDataContext";
import VisitDialog from "../visits/VisitDialog";
import { useVisits, visitDialogEvent } from "../visits/visitsContext";
import { accountDialogEvent, noticeEvent } from "./dialogEvents";

type OpenDialog = { kind: "visit"; spotId: string } | { kind: "account" } | null;

// Remembers for this tab that the visitor put the import off, so that the
// question is not repeated on every reload.
const importDismissedKey = "shikisimap.importDismissed";

function wasImportDismissed(): boolean {
  try {
    return window.sessionStorage.getItem(importDismissedKey) === "1";
  } catch {
    return false;
  }
}

// Shows the dialogs and notices that other components ask for through window
// events, and the question to import local records after signing in.
function DialogHost() {
  const { me } = useAuth();
  const { allSpots } = useMapData();
  const { localImportCount } = useVisits();
  const [open, setOpen] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [importDismissed, setImportDismissed] = useState(wasImportDismissed);

  useEffect(() => {
    function openVisit(event: Event) {
      setOpen({ kind: "visit", spotId: (event as CustomEvent<string>).detail });
    }
    function openAccount() {
      setOpen({ kind: "account" });
    }
    function openNotice(event: Event) {
      setNotice((event as CustomEvent<string>).detail);
    }
    window.addEventListener(visitDialogEvent, openVisit);
    window.addEventListener(accountDialogEvent, openAccount);
    window.addEventListener(noticeEvent, openNotice);
    return () => {
      window.removeEventListener(visitDialogEvent, openVisit);
      window.removeEventListener(accountDialogEvent, openAccount);
      window.removeEventListener(noticeEvent, openNotice);
    };
  }, []);

  const close = () => setOpen(null);

  function dismissImport() {
    try {
      window.sessionStorage.setItem(importDismissedKey, "1");
    } catch {
      // Without sessionStorage the question simply comes back on reload.
    }
    setImportDismissed(true);
  }

  const visitSpot = open?.kind === "visit" ? allSpots.find((s) => s.id === open.spotId) : undefined;
  const isImportOpen = open === null && me !== null && localImportCount > 0 && !importDismissed;

  return (
    <>
      {visitSpot ? <VisitDialog spot={visitSpot} onClose={close} /> : null}
      <AccountDialog open={open?.kind === "account"} onClose={close} />
      <Dialog open={isImportOpen} onClose={dismissImport} fullWidth maxWidth="xs">
        <DialogTitle>訪問記録の取り込み</DialogTitle>
        <DialogContent>
          <LocalImportSection onDone={dismissImport} />
          <DialogContentText variant="body2" sx={{ mt: 2 }}>
            あとで取り込む場合は、アカウントメニューから行えます。
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={dismissImport}>あとで</Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={notice !== null}
        autoHideDuration={6000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert severity="info" variant="filled" onClose={() => setNotice(null)} sx={{ width: "100%" }}>
          {notice}
        </Alert>
      </Snackbar>
    </>
  );
}

export default DialogHost;
