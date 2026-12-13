import type { Metadata } from "next";
import InvoiceGenerator from "../../InvoiceGenerator";

export const metadata: Metadata = {
  title: "Spa Invoice (A4) | The 2020 Wellness Spa",
  description:
    "Prefilled full-page A4 GST tax invoice for The 2020 Wellness Spa.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function SpaInvoiceV1Page() {
  return <InvoiceGenerator preset="spa" />;
}
