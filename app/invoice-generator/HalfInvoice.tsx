"use client";

import type { InvoiceState, Totals } from "./types";
import {
  amountInWords,
  fmt,
  paymentModeText,
  resolveStateCode,
  stateName,
} from "./utils";
import "./half.css";

type Props = {
  inv: InvoiceState;
  totals: Totals;
};

/** "2026-12-08" → "08/12/2026". */
function slashDate(iso: string): string {
  const m = (iso ?? "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || "—";
}

function fixed2(n: number): string {
  return (Number.isFinite(n) ? n : 0).toFixed(2);
}

/** Below this many lines, empty ruled space keeps the item box a fixed size. */
const ITEM_ROWS = 3;

/**
 * Half-A4 (A5 landscape, 210 × 148 mm) tax invoice in the classic
 * ruled style used by Indian billing software: GSTIN/PAN top-left,
 * serif business name, receiver block, item grid, HSN/SAC tax summary
 * and net amount box.
 */
export default function HalfInvoice({ inv, totals }: Props) {
  const { seller, buyer, meta } = inv;
  const intra = totals.isIntraState;

  const buyerState = (buyer.state ?? "").trim();
  const buyerCode = resolveStateCode(buyerState);
  const posRaw = (meta.placeOfSupply || buyerState || seller.state || "").trim();
  const posCode = resolveStateCode(posRaw);
  const pos = posCode ? `${posCode}-${stateName(posCode)}` : posRaw;

  const sellerPlace = [
    seller.address,
    [seller.city, seller.pincode].filter(Boolean).join(" - "),
    seller.state ? seller.state.toUpperCase() : "",
  ]
    .filter(Boolean)
    .join(", ");

  const buyerAddress = [
    buyer.address,
    [buyer.city, buyer.pincode].filter(Boolean).join(" - "),
  ]
    .filter(Boolean)
    .join("\n");
  const buyerContact = [buyer.phone, buyer.email].filter(Boolean).join(" | ");

  const mode = paymentModeText(inv.bank).toUpperCase();
  const totalGross = totals.itemRows.reduce((s, r) => s + r.gross, 0);
  const totalQty = totals.totalQty;
  const hasDisc = totals.itemRows.some((r) => r.lineDiscount > 0);
  const filler = Math.max(0, ITEM_ROWS - totals.itemRows.length);

  return (
    <div className="invoice-sheet half-sheet">
      {/* Prints this sheet on a half-A4 page. Rendered only on this
          template, so the A4 template keeps its own page size. */}
      <style>{`@media print { @page { size: 210mm 148mm; margin: 5mm; } }`}</style>

      <div className="hv-frame">
        {/* ── Header ── */}
        <div className="hv-head">
          <div className="hv-ids">
            {seller.gstin ? <div>GSTIN : {seller.gstin.toUpperCase()}</div> : null}
            {seller.pan ? <div>PAN : {seller.pan.toUpperCase()}</div> : null}
          </div>
          <div className="hv-doc">
            <div className="hv-doc-title">TAX INVOICE</div>
            <div className="hv-doc-copy">ORIGINAL FOR RECIPIENT</div>
          </div>
          <div className="hv-contact">
            {seller.phone ? <div>Ph : {seller.phone}</div> : null}
            {seller.email ? <div>{seller.email}</div> : null}
          </div>
        </div>
        <div className="hv-name">{seller.name || "Your Business Name"}</div>
        <div className="hv-place">{sellerPlace}</div>

        {/* ── Invoice no. / date ── */}
        <div className="hv-row2">
          <div className="hv-cell">
            <span>
              Invoice No.:<b>{meta.number || "—"}</b>
            </span>
            <span>
              Dated :<b>{slashDate(meta.date)}</b>
            </span>
          </div>
          <div className="hv-cell" />
        </div>

        {/* ── Receiver / tax status ── */}
        <div className="hv-row2 hv-party">
          <div className="hv-cell">
            <div className="hv-party-title">Detail of Receiver (Billed To)</div>
            <div className="hv-party-name">{buyer.name || "—"}</div>
            {buyerAddress ? <div className="hv-pre">{buyerAddress}</div> : null}
            <div className="hv-inline">
              {buyerState ? <span>State : {buyerState}</span> : null}
              {buyerCode ? <span>State Code {buyerCode}</span> : null}
            </div>
            {buyerContact ? <div>{buyerContact}</div> : null}
            <div className="hv-inline">
              {buyer.gstin ? (
                <span>
                  <b>GSTIN : {buyer.gstin.toUpperCase()}</b>
                </span>
              ) : null}
              {pos ? (
                <span>
                  <b>P.O.S. {pos}</b>
                </span>
              ) : null}
            </div>
          </div>
          <div className="hv-cell hv-status">
            <div>
              Tax is Payable On Reverse Charge :{meta.reverseCharge ? "YES" : "NO"}
            </div>
            {mode ? <div className="hv-mode">{mode}</div> : null}
            {inv.taxInclusive ? (
              <div className="hv-muted">Prices are inclusive of GST</div>
            ) : null}
          </div>
        </div>

        {/* ── Items ── */}
        <table className="hv-items">
          <colgroup>
            <col style={{ width: "5%" }} />
            <col />
            <col style={{ width: "9%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "7%" }} />
            <col style={{ width: "6%" }} />
            <col style={{ width: "10%" }} />
            {hasDisc ? <col style={{ width: "8%" }} /> : null}
            <col style={{ width: "12%" }} />
            <col style={{ width: "12%" }} />
          </colgroup>
          <thead>
            <tr>
              <th>Sr</th>
              <th>{inv.labels.colDescription || "Description"}</th>
              <th>
                HSN/SAC
                <br />
                Code
              </th>
              <th>GST%</th>
              <th>Qty.</th>
              <th>UOM</th>
              <th>Rate</th>
              {hasDisc ? <th>Disc.</th> : null}
              <th>Total Amount</th>
              <th>Taxable Amt.</th>
            </tr>
          </thead>
          <tbody>
            {totals.itemRows.map((r, i) => (
              <tr key={r.key}>
                <td className="c">{i + 1}</td>
                <td className="b">{r.item.description || "—"}</td>
                <td className="c">{r.item.hsn}</td>
                <td className="n">{fixed2(r.gstRate)}</td>
                <td className="n">{fixed2(Number(r.item.qty) || 0)}</td>
                <td className="c">{r.item.uom}</td>
                <td className="n">{fixed2(Number(r.item.rate) || 0)}</td>
                {hasDisc ? (
                  <td className="n">{r.lineDiscount > 0 ? fixed2(r.lineDiscount) : ""}</td>
                ) : null}
                <td className="n">{fmt(r.gross - r.lineDiscount)}</td>
                <td className="n">{fmt(r.taxable)}</td>
              </tr>
            ))}
            {filler > 0 ? (
              <tr className="hv-filler" style={{ height: `${filler * 5}mm` }}>
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
                {hasDisc ? <td /> : null}
                <td />
                <td />
              </tr>
            ) : null}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2} className="b">
                TOTAL :
              </td>
              <td colSpan={2} />
              <td className="n b">{fixed2(totalQty)}</td>
              <td colSpan={hasDisc ? 3 : 2} />
              <td className="n b">{fmt(totalGross - totals.lineDiscountTotal)}</td>
              <td className="n b">{fmt(totals.totalTaxable)}</td>
            </tr>
          </tfoot>
        </table>

        {/* ── Tax summary / tax totals ── */}
        <div className="hv-row2 hv-tax">
          <div className="hv-cell">
            <table className="hv-mono">
              <thead>
                <tr>
                  <th>HSN/SAC</th>
                  <th>TAXABLE</th>
                  {intra ? (
                    <>
                      <th>SGST%</th>
                      <th>AMOUNT</th>
                      <th>CGST%</th>
                      <th>AMOUNT</th>
                    </>
                  ) : (
                    <>
                      <th>IGST%</th>
                      <th>AMOUNT</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {totals.hsnSummary.map((r) => (
                  <tr key={r.key}>
                    <td>{r.hsn}</td>
                    <td>{fixed2(r.taxable)}</td>
                    {intra ? (
                      <>
                        <td>{fixed2(r.gstRate / 2)}%</td>
                        <td>{fixed2(r.sgst)}</td>
                        <td>{fixed2(r.gstRate / 2)}%</td>
                        <td>{fixed2(r.cgst)}</td>
                      </>
                    ) : (
                      <>
                        <td>{fixed2(r.gstRate)}%</td>
                        <td>{fixed2(r.igst)}</td>
                      </>
                    )}
                  </tr>
                ))}
                <tr className="hv-mono-total">
                  <td>TOTAL---&gt;</td>
                  <td>{fixed2(totals.totalTaxable)}</td>
                  {intra ? (
                    <>
                      <td />
                      <td>{fixed2(totals.totalSgst)}</td>
                      <td />
                      <td>{fixed2(totals.totalCgst)}</td>
                    </>
                  ) : (
                    <>
                      <td />
                      <td>{fixed2(totals.totalIgst)}</td>
                    </>
                  )}
                </tr>
              </tbody>
            </table>
          </div>
          <div className="hv-cell hv-sums">
            {intra ? (
              <>
                <div>
                  <span>SGST Amount</span>
                  <span>{fmt(totals.totalSgst)}</span>
                </div>
                <div>
                  <span>CGST Amount</span>
                  <span>{fmt(totals.totalCgst)}</span>
                </div>
              </>
            ) : (
              <div>
                <span>IGST Amount</span>
                <span>{fmt(totals.totalIgst)}</span>
              </div>
            )}
            {totals.chargesTotal > 0 ? (
              <div>
                <span>Other Charges</span>
                <span>{fmt(totals.chargesTotal)}</span>
              </div>
            ) : null}
            {totals.globalDiscountAmount > 0 ? (
              <div>
                <span>Discount</span>
                <span>-{fmt(totals.globalDiscountAmount)}</span>
              </div>
            ) : null}
            <div>
              <span>Round Off</span>
              <span>{fmt(totals.roundOff)}</span>
            </div>
          </div>
        </div>

        {/* ── Words / net amount ── */}
        <div className="hv-row2 hv-net">
          <div className="hv-cell">
            <div>
              <b>Amount In Words</b>{" "}
              {amountInWords(totals.grandTotal).toUpperCase()}
            </div>
            <div className="hv-cert">
              Certified that the Particulars given above are true and correct.
            </div>
          </div>
          <div className="hv-cell hv-net-amt">
            <b>
              NET
              <br />
              AMOUNT :
            </b>
            <strong>{fmt(totals.grandTotal)}</strong>
          </div>
        </div>

        {/* ── Terms / signatures ── */}
        <div className="hv-row2 hv-sign">
          <div className="hv-cell hv-terms">
            {inv.terms ? (
              <>
                <div className="hv-terms-title">Terms &amp; Conditions</div>
                <div className="hv-pre">{inv.terms}</div>
              </>
            ) : null}
            <div className="hv-cust-sign">Customer&apos;s Signature</div>
          </div>
          <div className="hv-cell hv-auth">
            <div className="hv-for">For {seller.name || "Your Business"}</div>
            {inv.signature ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={inv.signature} alt="Signature" className="hv-sig-img" />
            ) : null}
            <div>Auth.Signatory</div>
          </div>
        </div>
      </div>
    </div>
  );
}
