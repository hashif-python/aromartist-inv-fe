import React from 'react';
import { InvoiceReceipt } from './InvoiceReceipt';
import { Printer, X } from 'lucide-react';

export const InvoiceDetailModal = ({ isOpen, invoice, onClose, thermal = false }) => {
  if (!isOpen || !invoice) return null;

  const handlePrint = () => window.print();
  return (
    <>
      {/* Print-friendly CSS rule to hide everything outside receipt during window.print() */}
      <style>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          #printable-invoice-area, #printable-invoice-area * {
            visibility: visible !important;
          }
          #printable-invoice-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: ${thermal ? '72mm' : '100%'} !important;
            max-width: ${thermal ? '72mm' : 'none'} !important;
            margin: 0 !important;
            padding: ${thermal ? '2mm' : '20px'} !important;
            box-shadow: none !important;
            border: none !important;
            background: white !important;
          }
          #invoice-dialog-wrapper, #invoice-preview-panel {position:static !important; display:block !important; overflow:visible !important; max-height:none !important; padding:0 !important; margin:0 !important; background:transparent !important;}
          .no-print {
            display: none !important;
          }
          @page { size: ${thermal ? '80mm auto' : 'auto'}; margin: ${thermal ? '3mm' : '8mm'}; }
        }
      `}</style>

      <div id="invoice-dialog-wrapper" className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
        <div id="invoice-preview-panel" className="erp-panel   max-w-2xl w-full p-6 my-8 max-h-[90vh] overflow-y-auto">
          {/* Action Header (hidden in print) */}
          <div className="flex items-center justify-between border-b border-gray-200 pb-4 mb-6 no-print">
            <span className="text-xs font-mono font-bold text-[var(--primary)] uppercase">Invoice Receipt Preview</span>
            <div className="flex items-center space-x-2">
              <button
                onClick={handlePrint}
                className="px-4 py-2 bg-[var(--primary)] hover:bg-gray-800 text-white font-bold text-xs rounded-xl shadow-xs flex items-center space-x-1.5 transition-colors"
              >
                <Printer className="w-4 h-4 text-[var(--primary)]" />
                <span>Print Receipt</span>
              </button>
              <button aria-label="Close dialog" onClick={onClose} className="p-2 text-gray-500 hover:text-gray-600 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <InvoiceReceipt invoice={invoice} thermal={thermal} showReturnPolicy />
        </div>
      </div>
    </>
  );
};
