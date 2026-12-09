import ScannerDialog from './ScannerDialog.jsx';

export default function ScannerHelpDialog({ open, onClose, children }) {
  return <ScannerDialog open={open} onClose={onClose} title="Help / setup" titleId="scanner-help-title" closeLabel="Close help" className="ps-scanner-help-dialog">
    {children}
  </ScannerDialog>;
}
