import React from 'react';
import './InvoiceReceipt.css';

const currency = value => Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '—';
const recordedDate = invoice => invoice.receiptDate || (/^\d{4}-\d{2}-\d{2}/.test(invoice.date||'') ? invoice.date.slice(0,10).split('-').reverse().join('-') : '—');
function recordedTime(invoice){
  if(invoice.receiptTime)return invoice.receiptTime;
  if(!invoice.createdAt || !/T\d{2}:\d{2}/.test(invoice.createdAt))return '';
  const d=new Date(invoice.createdAt);
  return Number.isNaN(d.getTime())?'':d.toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).toUpperCase();
}

export function InvoiceReceipt({invoice,thermal=false,id='printable-invoice-area',showReturnPolicy=false}){
  const tax=Number(invoice.taxTotal??invoice.tax??invoice.gstAmount??0);
  const discount=Number(invoice.discount??0);
  const subtotal=invoice.subtotal??Number(invoice.total??0)+discount;
  const split=invoice.paymentMethod==='Split';
  const items=invoice.items||[];
  const info=(label,value)=> <div className="receipt-total-row flex justify-between gap-3"><span>{label}</span><span className="tabular-nums text-right">{value}</span></div>;
  return <div id={id} className={`bg-white text-black mx-auto ${thermal?'thermal-receipt font-mono text-[11px] max-w-[320px] p-3':'font-sans text-sm p-6'}`} style={{overflowWrap:'anywhere'}}>
    <div className="text-center pb-3 border-b border-dashed border-gray-400">
      <h1 className={`font-bold ${thermal?'text-lg':'text-2xl'}`}>{invoice.receiptBusinessName||'Aromartist Perfume'}</h1>
      {invoice.branchAddress&&<p>{invoice.branchAddress}</p>}
      {invoice.branchPhone&&<p>Phone: {invoice.branchPhone}</p>}
      {invoice.branchName&&<p className="text-[11px]">{invoice.branchName}</p>}
      <p className="font-bold mt-1">{tax>0?'TAX INVOICE':'SALES RECEIPT'}</p>
    </div>
    <div className="py-3 border-b border-dashed border-gray-400 space-y-1">
      <div className="flex justify-between flex-wrap gap-x-3"><span><strong>Bill No:</strong> {invoice.invoiceNumber}</span><span><strong>Date:</strong> {recordedDate(invoice)}</span></div>
      {recordedTime(invoice)&&<p><strong>Time:</strong> {recordedTime(invoice)}</p>}
      <p><strong>Payment:</strong> {invoice.paymentMethod||'—'}</p>
      {split&&invoice.payments?.map((p,idx)=><div key={idx}>{info(p.method,currency(p.amount))}</div>)}
      <p><strong>Customer:</strong> {invoice.customerName||'Walk-in customer'}</p>
      <p><strong>Phone:</strong> {invoice.customerMobile||'—'}</p>
      <p><strong>Order Type:</strong> {invoice.orderType||'Sale'}</p>
      {invoice.salesperson&&<p><strong>Cashier:</strong> {invoice.salesperson}</p>}
    </div>
    {thermal?<section className="thermal-items" aria-label="Receipt items"><strong>ITEM</strong>
      {items.map((item,index)=><div key={item.id||index} className="thermal-item border-b border-dashed border-gray-300 py-2">
        <strong>{item.productName}</strong>{item.sku&&<div>{item.sku}</div>}
        {info('QTY',item.qty)}{info('RATE',currency(item.rate))}{info('AMOUNT',currency(item.total))}
        {Number(item.discount)>0&&info('Item discount',currency(item.discount))}
      </div>)}</section>:<>
    <table className="w-full border-collapse my-2 tabular-nums" style={{tableLayout:'fixed',fontSize:thermal?'10px':'12px'}}>
      <colgroup><col style={{width:thermal?'40%':'44%'}}/><col style={{width:'12%'}}/><col style={{width:thermal?'24%':'22%'}}/><col style={{width:'24%'}}/></colgroup>
      <thead><tr className="border-y border-dashed border-gray-400">
        <th className="py-2 text-left">ITEM</th><th className="py-2 text-right">QTY</th><th className="py-2 text-right">RATE</th><th className="py-2 text-right">AMOUNT</th>
      </tr></thead>
      <tbody>{items.map((item,index)=><tr key={item.id||index} className="border-b border-dashed border-gray-300 align-top">
        <td className="py-2 pr-1"><span className="font-semibold">{item.productName}</span>{item.sku&&<span className="block text-[10px]">{item.sku}</span>}{Number(item.discount)>0&&<span className="block text-[10px]">Discount: {currency(item.discount)}</span>}</td>
        <td className="py-2 text-right">{item.qty}</td><td className="py-2 text-right">{currency(item.rate)}</td><td className="py-2 text-right">{currency(item.total)}</td>
      </tr>)}</tbody>
    </table>
    </>}
    <div className="space-y-1 py-2">
      {info('Sub Total',currency(subtotal))}
      {info('(-) Discount',currency(discount))}
      {tax>0&&<>{info('Taxable value',currency(invoice.taxableAmount??Number(invoice.total)-tax))}
        {Number(invoice.igst)>0?info('IGST',currency(invoice.igst)):(invoice.cgst!=null&&invoice.sgst!=null&&Number(invoice.cgst)+Number(invoice.sgst)>0?<>{info('CGST',currency(invoice.cgst))}{info('SGST',currency(invoice.sgst))}</>:info('GST (recorded)',currency(tax)))}
      </>}
      <div className="border-y border-dashed border-gray-500 py-2 mt-2 font-bold text-base">{info('Grand Total',`INR ${currency(invoice.total)}`)}</div>
      {invoice.paid!=null&&info('Paid',currency(invoice.paid))}
      {invoice.tendered!=null&&info('Received',currency(invoice.tendered))}
      {invoice.change!=null&&info('Change',currency(invoice.change))}
    </div>
    <div className="text-center pt-3 border-t border-dashed border-gray-400"><p className="font-bold">Thank you. Visit Again!</p>{showReturnPolicy&&<p className="text-[10px] mt-1">Please keep this invoice for returns or exchanges within 7 days.</p>}<p className="text-[10px] mt-2">Powered by Perfumosol</p></div>
  </div>;
}
