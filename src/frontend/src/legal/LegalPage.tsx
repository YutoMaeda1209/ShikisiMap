import Button from "@mui/material/Button";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

type LegalPageProps = {
  title: string;
  updatedOn: string;
  sections: { heading: string; body: ReactNode }[];
};

function LegalPage({ title, updatedOn, sections }: LegalPageProps) {
  return (
    <Container maxWidth="md" sx={{ py: 3 }}>
      <Button href="/">地図に戻る</Button>
      <Typography variant="h5" component="h1" sx={{ my: 2 }}>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        最終更新日: {updatedOn}
      </Typography>
      {sections.map(({ heading, body }) => (
        <Typography key={heading} component="section" variant="body1" sx={{ mt: 3, overflowWrap: "anywhere" }}>
          <Typography variant="h6" component="h2">
            {heading}
          </Typography>
          {body}
        </Typography>
      ))}
    </Container>
  );
}

export default LegalPage;
