import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import Accordion from "@mui/material/Accordion";
import AccordionDetails from "@mui/material/AccordionDetails";
import AccordionSummary from "@mui/material/AccordionSummary";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Link from "@mui/material/Link";
import Typography from "@mui/material/Typography";
import { useEffect, useState } from "react";
import { fetchLicenses, type LibraryLicense } from "../api";

function LicensesPage() {
  const [libraries, setLibraries] = useState<LibraryLicense[]>([]);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    fetchLicenses().then(setLibraries, () => setHasError(true));
  }, []);

  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Button href="/">地図に戻る</Button>
      <Typography variant="h5" component="h1" sx={{ my: 2 }}>
        ライセンス
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        このサイトで使用しているライブラリの一覧です。
      </Typography>
      {hasError ? <Alert severity="error">一覧を読み込めませんでした。</Alert> : null}
      {libraries.map(({ name, version, identifier, text }) => (
        <Accordion
          key={`${name}@${version}`}
          variant="outlined"
          disableGutters
          slotProps={{ transition: { unmountOnExit: true } }}
        >
          <AccordionSummary expandIcon={<ExpandMoreIcon />}>
            <Typography sx={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
              {name} {version}
            </Typography>
            <Typography color="text.secondary" sx={{ mx: 1 }}>
              {identifier}
            </Typography>
          </AccordionSummary>
          <AccordionDetails>
            <Link
              href={`https://www.npmjs.com/package/${name}`}
              target="_blank"
              rel="noopener noreferrer"
              variant="body2"
            >
              npmで見る
            </Link>
            {text ? (
              <Typography variant="body2" sx={{ mt: 1, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                {text}
              </Typography>
            ) : null}
          </AccordionDetails>
        </Accordion>
      ))}
    </Container>
  );
}

export default LicensesPage;
