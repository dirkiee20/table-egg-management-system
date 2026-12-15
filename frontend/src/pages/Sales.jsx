import React, { useState, useEffect } from 'react';
import { FileText, CheckCircle2, CircleDollarSign, PlusCircle, Trash2, X, Loader2, AlertCircle, History, CreditCard } from 'lucide-react';
import { api } from '../services/api';
import '../App.css';

const DEFAULT_PRICING = {
  Jumbo: 300,
  'Extra-Large': 285,
  Large: 270,
  Medium: 255,
  Small: 240,
  Peewee: 225
};

const SALE_GRADES = ['Jumbo', 'Extra-Large', 'Large', 'Medium', 'Small', 'Peewee'];
const GRADE_TO_FIELD = {
  Jumbo: 'jumbo',
  'Extra-Large': 'extralarge',
  Large: 'large',
  Medium: 'medium',
  Small: 'small',
  Peewee: 'peewee'
};

const FIELD_TO_GRADE = {
  jumbo: 'Jumbo',
  extralarge: 'Extra-Large',
  large: 'Large',
  medium: 'Medium',
  small: 'Small',
  peewee: 'Peewee'
};

const Sales = () => {
  const [sales, setSales] = useState([]);
  const [customerFilter, setCustomerFilter] = useState('');
  const [addressFilter, setAddressFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const customerQuery = customerFilter.trim().toLowerCase();
  const addressQuery = addressFilter.trim().toLowerCase();
  const filteredSales = sales.filter(sale =>
    (sale.customer_name || sale.customer || '').toLowerCase().includes(customerQuery) &&
    (sale.address || '').toLowerCase().includes(addressQuery) &&
    (!paymentFilter || sale.status === paymentFilter)
  );

  const [loading, setLoading] = useState(true);
  const [errorMarker, setErrorMarker] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Payment modal state
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [paymentSale, setPaymentSale] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentNotes, setPaymentNotes] = useState('');
  const [isPaymentSubmitting, setIsPaymentSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState(null);

  // Payment history modal state
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [historySale, setHistorySale] = useState(null);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  
  // Point of Sale Form State
  const [customerName, setCustomerName] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [address, setAddress] = useState('');
  const [saleDate, setSaleDate] = useState(new Date().toISOString().split('T')[0]);
  const [isPaid, setIsPaid] = useState(true);
  const [amountPaid, setAmountPaid] = useState('');
  const [discount, setDiscount] = useState(0);
  const [lineItems, setLineItems] = useState([
    { id: 1, grade: 'Large', quantity: 10, price: DEFAULT_PRICING.Large }
  ]);
  const [editingId, setEditingId] = useState(null);

  // Pricing from local storage
  const [pricing, setPricing] = useState(DEFAULT_PRICING);

  useEffect(() => {
    const saved = localStorage.getItem('egg_pricing');
    if (saved) {
      try {
        setPricing(JSON.parse(saved));
      } catch (e) {}
    }
  }, []);

  useEffect(() => {
    loadSales();
  }, []);

  const getPriceForGrade = (grade) => pricing[grade] || DEFAULT_PRICING[grade] || 0;

  const loadSales = async () => {
    try {
      setLoading(true);
      const data = await api.sales.getAll();
      setSales(data);
    } catch (err) {
      console.error(err);
      setErrorMarker("Failed to retrieve sales ledger.");
    } finally {
      setLoading(false);
    }
  };

  const openPaymentModal = (sale) => {
    setPaymentSale(sale);
    setPaymentAmount('');
    setPaymentDate(new Date().toISOString().split('T')[0]);
    setPaymentNotes('');
    setPaymentError(null);
    setIsPaymentModalOpen(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setIsPaymentSubmitting(true);
    setPaymentError(null);
    try {
      const amountNum = Number(paymentAmount);
      console.log('[PAYMENT] Recording payment:', {
        saleId: paymentSale.id,
        amount: amountNum,
        date: paymentDate,
        notes: paymentNotes,
        currentBalance: paymentSale.balance
      });

      // Use the dedicated POST /sales/{id}/payments endpoint
      const result = await api.sales.recordPayment(paymentSale.id, {
        amount_paid: amountNum,
        payment_date: paymentDate,
        notes: paymentNotes || null
      });
      
      console.log('[PAYMENT] Payment recorded successfully:', result);

      // Reload the full sales list
      const freshSales = await api.sales.getAll();
      setSales(freshSales);
      const freshSale = freshSales.find(s => s.id === paymentSale.id);
      console.log('[PAYMENT] Fresh sale data:', freshSale);

      // Always refresh history for this invoice
      const saleIdToRefresh = paymentSale.id;
      try {
        const history = await api.sales.getPayments(saleIdToRefresh);
        console.log('[PAYMENT] Payment history:', history);
        // If history modal is open for this invoice, update it live
        if (isHistoryModalOpen && historySale?.id === saleIdToRefresh) {
          if (freshSale) setHistorySale(freshSale);
          setPaymentHistory(history);
        }
      } catch (err) {
        console.error('[PAYMENT] Failed to fetch history:', err);
      }

      setIsPaymentModalOpen(false);
      setPaymentAmount('');
      setPaymentNotes('');
    } catch (err) {
      console.error('[PAYMENT ERROR]', err);
      setPaymentError(err.message || 'Failed to record payment.');
    } finally {
      setIsPaymentSubmitting(false);
    }
  };

  const openHistoryModal = async (sale) => {
    console.log('[HISTORY] Opening history modal for sale:', sale.id);
    // Always use the freshest copy from the sales list
    const freshSale = sales.find(s => s.id === sale.id) || sale;
    setHistorySale(freshSale);
    setPaymentHistory([]);
    setIsHistoryModalOpen(true);
    setHistoryLoading(true);
    try {
      const data = await api.sales.getPayments(freshSale.id);
      console.log('[HISTORY] Loaded payment history:', data);
      setPaymentHistory(data);
    } catch (err) {
      console.error('[HISTORY ERROR] Failed to load payment history:', err);
      setPaymentHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const addLineItem = () => {
    setLineItems([...lineItems, { id: Date.now(), grade: 'Medium', quantity: 1, price: getPriceForGrade('Medium') }]);
  };

  const removeLineItem = (id) => {
    if (lineItems.length > 1) {
      setLineItems(lineItems.filter(item => item.id !== id));
    }
  };

  const updateLineItem = (id, field, value) => {
    setLineItems(lineItems.map(item => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };
        if (field === 'grade') {
          updated.price = getPriceForGrade(value);
        }
        return updated;
      }
      return item;
    }));
  };

  const calculateTotal = () => {
    const subtotal = lineItems.reduce((sum, item) => sum + (Number(item.quantity) * Number(item.price)), 0);
    return Math.max(0, subtotal - Number(discount));
  };
  
  const calculateTotalQuantity = () => {
    return lineItems.reduce((sum, item) => sum + Number(item.quantity), 0);
  };

  const calculateSizeQuantities = () => {
    return lineItems.reduce((totals, item) => {
      const field = GRADE_TO_FIELD[item.grade];
      if (field) {
        totals[field] += Number(item.quantity) || 0;
      }
      return totals;
    }, { jumbo: 0, extralarge: 0, large: 0, medium: 0, small: 0, peewee: 0 });
  };

  const buildLineItemsFromSale = (sale) => {
    const savedItems = Object.entries(FIELD_TO_GRADE)
      .map(([field, grade]) => ({
        id: field,
        grade,
        quantity: Number(sale[field]) || 0,
        price: getPriceForGrade(grade)
      }))
      .filter(item => item.quantity > 0);

    if (savedItems.length > 0) {
      return savedItems;
    }

    return [{ id: 1, grade: 'Mixed', quantity: sale.traysSold, price: sale.pricePerTray }];
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMarker(null);
    
    try {
      const totalQty = calculateTotalQuantity();
      const totalAmt = calculateTotal();
      const avgPrice = totalQty > 0 ? (totalAmt / totalQty) : 0;
      const sizeQuantities = calculateSizeQuantities();
      
      const amtPaidNum = isPaid ? totalAmt : (Number(amountPaid) || 0);
      const balance = Math.max(0, totalAmt - amtPaidNum);
      
      let finalStatus = 'Unpaid';
      if (balance === 0) finalStatus = 'Paid';
      else if (balance < totalAmt) finalStatus = 'Partial';

      const payload = {
        customer_name: customerName || 'Walk-in Customer',
        contact_no: contactNo,
        address: address,
        date: saleDate,
        traysSold: totalQty,
        ...sizeQuantities,
        pricePerTray: Number(avgPrice.toFixed(2)),
        total: Number(totalAmt.toFixed(2)),
        balance: Number(balance.toFixed(2)),
        status: finalStatus
      };

      if (editingId) {
        await api.sales.update(editingId, payload);
      } else {
        await api.sales.create(payload);
      }

      // Reload sales to fetch new row and verify inventory deduction
      await loadSales();
      setIsModalOpen(false);
      
      // Reset form
      setCustomerName('');
      setContactNo('');
      setAddress('');
      setDiscount(0);
      setAmountPaid('');
      setEditingId(null);
      setLineItems([{ id: Date.now(), grade: 'Large', quantity: 10, price: getPriceForGrade('Large') }]);
    } catch (err) {
      console.error("Sale failed:", err);
      // Surface backend validation errors (like insufficient inventory)
      setErrorMarker(err.message || "Failed to process sale due to network/inventory constraints.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openForm = (sale = null) => {
    if (sale) {
      setEditingId(sale.id);
      setCustomerName(sale.customer_name || sale.customer || '');
      setContactNo(sale.contact_no || '');
      setAddress(sale.address || '');
      setSaleDate(sale.date);
      setLineItems(buildLineItemsFromSale(sale));
      setDiscount(0);
      setIsPaid(sale.status === 'Paid');
      setAmountPaid(sale.total - (sale.balance || 0));
    } else {
      setEditingId(null);
      setCustomerName('');
      setContactNo('');
      setAddress('');
      setDiscount(0);
      setAmountPaid('');
      setLineItems([{ id: Date.now(), grade: 'Large', quantity: 1, price: getPriceForGrade('Large') }]);
    }
    setIsModalOpen(true);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Sales Transactions</h2>
        <button className="btn-primary" onClick={() => openForm()}>
          <CircleDollarSign size={18} /> New Egg Sale
        </button>
      </div>

      {errorMarker && !isModalOpen && (
        <div className="alert alert-error"><AlertCircle size={16} />{errorMarker}</div>
      )}

      <div className="card">
        <h3 style={{ fontSize: '1.125rem', color: 'var(--text-main)', marginBottom: '16px' }}>Invoice Ledger</h3>
        <div className="filter-bar">
          <input type="search" aria-label="Customer name" placeholder="Customer name"
            value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} />
          <input type="search" aria-label="Customer address" placeholder="Customer address"
            value={addressFilter} onChange={e => setAddressFilter(e.target.value)} />
          <select aria-label="Payment status" value={paymentFilter} onChange={e => setPaymentFilter(e.target.value)}>
            <option value="">All payment statuses</option>
            <option value="Paid">Fully paid</option>
            <option value="Partial">Partially paid</option>
          </select>
          <button type="button" className="btn-secondary" onClick={() => {
            setCustomerFilter('');
            setAddressFilter('');
            setPaymentFilter('');
          }}>Clear filters</button>
        </div>
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Invoice ID</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Contact</th>
                <th>Address</th>
                <th className="text-right">Quantity</th>
                <th className="text-right">Total (₱)</th>
                <th className="text-right">Balance</th>
                <th>Payment Status</th>
                <th>Staff Incharge</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center', padding: '32px' }}>
                    <Loader2 className="spin" size={24} style={{ margin: '0 auto', color: 'var(--primary)' }} />
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan="11" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                    {sales.length ? 'No invoices match these filters.' : 'No sales recorded yet.'}
                  </td>
                </tr>
              ) : filteredSales.map(sale => (
                <tr key={sale.id}>
                  <td className="font-medium text-muted">INV-{sale.id}</td>
                  <td>{sale.date}</td>
                  <td className="font-medium">{sale.customer_name || sale.customer}</td>
                  <td className="text-muted">{sale.contact_no || '-'}</td>
                  <td className="text-muted">{sale.address || '-'}</td>
                  <td className="text-right">{sale.traysSold} Trays</td>
                  <td className="text-right font-medium">₱{sale.total?.toFixed(2)}</td>
                  <td className="text-right" style={{ color: sale.balance > 0 ? 'var(--danger)' : 'var(--success)' }}>
                    ₱{(sale.balance || 0).toFixed(2)}
                  </td>
                  <td>
                    {sale.status === 'Paid' ? (
                      <span className="badge badge-success"><CheckCircle2 size={11} /> PAID</span>
                    ) : sale.status === 'Partial' ? (
                      <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>PARTIAL</span>
                    ) : (
                      <span className="badge badge-error">UNPAID</span>
                    )}
                  </td>
                  <td className="text-muted">{sale.staff_incharge || '-'}</td>
                  <td className="actions-cell">
                    <button className="action-btn edit" onClick={() => openForm(sale)} title="Edit Sale">
                      <FileText size={16} />
                    </button>
                    {sale.balance > 0 && (
                      <button className="action-btn" onClick={() => openPaymentModal(sale)} title="Record Payment"
                        style={{ color: '#b45309', background: '#fef3c7', border: '1px solid #fde68a' }}>
                        <CreditCard size={16} />
                      </button>
                    )}
                    <button className="action-btn" onClick={() => openHistoryModal(sale)} title="Payment History"
                      style={{ color: 'var(--primary)', background: 'var(--primary-bg)', border: '1px solid var(--primary-light)' }}>
                      <History size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Modal */}
      {isPaymentModalOpen && paymentSale && (
        <div className="modal-overlay" onClick={() => !isPaymentSubmitting && setIsPaymentModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3><CreditCard size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />Record Payment</h3>
              <button className="close-btn" onClick={() => !isPaymentSubmitting && setIsPaymentModalOpen(false)}><X size={20} /></button>
            </div>

            <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>INV-{paymentSale.id} — {paymentSale.customer_name || paymentSale.customer}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-main)' }}>Invoice Total</span>
                <span style={{ fontWeight: '600' }}>₱{paymentSale.total?.toFixed(2)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '4px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--danger)' }}>Outstanding Balance</span>
                <span style={{ fontWeight: '700', color: 'var(--danger)' }}>₱{(paymentSale.balance || 0).toFixed(2)}</span>
              </div>
            </div>

            {paymentError && (
              <div className="alert alert-error" style={{ margin: '0 0 16px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} /> {paymentError}
              </div>
            )}

            <form onSubmit={handleRecordPayment} className="standard-form">
              <div className="form-group">
                <label>Amount Paid (₱)</label>
                <input
                  type="number" min="0.01" step="0.01" required
                  placeholder={`Max ₱${(paymentSale.balance || 0).toFixed(2)}`}
                  value={paymentAmount}
                  onChange={e => setPaymentAmount(e.target.value)}
                  disabled={isPaymentSubmitting}
                />
              </div>
              <div className="form-group">
                <label>Payment Date</label>
                <input type="date" required value={paymentDate} onChange={e => setPaymentDate(e.target.value)} disabled={isPaymentSubmitting} />
              </div>
              <div className="form-group">
                <label>Notes (optional)</label>
                <input type="text" placeholder="e.g. Cash payment, GCash, etc." value={paymentNotes} onChange={e => setPaymentNotes(e.target.value)} disabled={isPaymentSubmitting} />
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '8px' }}>
                <button type="button" className="btn-secondary" onClick={() => setIsPaymentModalOpen(false)} disabled={isPaymentSubmitting}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={isPaymentSubmitting}>
                  {isPaymentSubmitting ? <Loader2 className="spin" size={16} /> : <CheckCircle2 size={16} />}
                  {isPaymentSubmitting ? 'Saving...' : 'Save Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Payment History Modal */}
      {isHistoryModalOpen && historySale && (
        <div className="modal-overlay" onClick={() => setIsHistoryModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <div className="modal-header">
              <h3><History size={18} style={{ marginRight: '8px', verticalAlign: 'middle' }} />Payment History</h3>
              <button className="close-btn" onClick={() => setIsHistoryModalOpen(false)}><X size={20} /></button>
            </div>

            <div style={{ background: '#f8fafc', borderRadius: '8px', padding: '12px 16px', marginBottom: '16px', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '4px' }}>INV-{historySale.id}</div>
              <div style={{ fontWeight: '600', fontSize: '1rem', color: 'var(--text-main)' }}>{historySale.customer_name || historySale.customer}</div>
              <div style={{ display: 'flex', gap: '24px', marginTop: '8px', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Invoice Total</div>
                  <div style={{ fontWeight: '600' }}>₱{historySale.total?.toFixed(2)}</div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Current Balance</div>
                  <div style={{ fontWeight: '600', color: historySale.balance > 0 ? 'var(--danger)' : 'var(--success)' }}>
                    ₱{(historySale.balance || 0).toFixed(2)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status</div>
                  <div>
                    {historySale.status === 'Paid' ? (
                      <span className="badge badge-success"><CheckCircle2 size={11} /> PAID</span>
                    ) : historySale.status === 'Partial' ? (
                      <span className="badge" style={{ backgroundColor: '#fef3c7', color: '#b45309' }}>PARTIAL</span>
                    ) : (
                      <span className="badge badge-error">UNPAID</span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {historyLoading ? (
              <div style={{ textAlign: 'center', padding: '32px' }}>
                <Loader2 className="spin" size={24} style={{ margin: '0 auto', color: 'var(--primary)' }} />
              </div>
            ) : paymentHistory.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)', fontSize: '0.875rem' }}>
                No payment records yet for this invoice.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {paymentHistory.map((entry, idx) => (
                  <div key={entry.id} style={{
                    display: 'flex', alignItems: 'flex-start', gap: '12px',
                    padding: '12px 14px', borderRadius: '8px',
                    background: idx % 2 === 0 ? '#f8fafc' : '#fff',
                    border: '1px solid #e2e8f0'
                  }}>
                    <div style={{
                      width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0,
                      background: 'var(--success-bg)', color: 'var(--success)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: '700'
                    }}>
                      {idx + 1}
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
                        <span style={{ fontWeight: '700', color: 'var(--success)', fontSize: '1rem' }}>+₱{entry.amount_paid?.toFixed(2)}</span>
                        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{entry.payment_date}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                        Balance: <span style={{ color: 'var(--danger)', fontWeight: '500' }}>₱{entry.balance_before?.toFixed(2)}</span>
                        {' → '}
                        <span style={{ color: entry.balance_after === 0 ? 'var(--success)' : 'var(--danger)', fontWeight: '500' }}>₱{entry.balance_after?.toFixed(2)}</span>
                      </div>
                      {entry.notes && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px', fontStyle: 'italic' }}>{entry.notes}</div>}
                      {entry.recorded_by && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>Recorded by: {entry.recorded_by}</div>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              {historySale.balance > 0 && (
                <button className="btn-primary" onClick={() => openPaymentModal(historySale)}>
                  <CreditCard size={16} /> Record Payment
                </button>
              )}
              <button className="btn-secondary" onClick={() => setIsHistoryModalOpen(false)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => !isSubmitting && setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '650px' }}>
            <div className="modal-header">
              <h3>Point of Sale (New Order)</h3>
              <button className="close-btn" onClick={() => !isSubmitting && setIsModalOpen(false)}><X size={20} /></button>
            </div>

            {errorMarker && (
              <div className="alert alert-error" style={{ margin: '0 0 16px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0 }} /> {errorMarker}
              </div>
            )}
            
            <form onSubmit={handleSubmit} className="standard-form">
              <div className="form-row">
                <div className="form-group">
                  <label>Customer Name</label>
                  <input type="text" placeholder="Walk-in Customer" value={customerName} onChange={e => setCustomerName(e.target.value)} disabled={isSubmitting} />
                </div>
                <div className="form-group">
                  <label>Sale Date</label>
                  <input type="date" required value={saleDate} onChange={e => setSaleDate(e.target.value)} disabled={isSubmitting} />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Contact Number</label>
                  <input type="text" placeholder="e.g. 09123456789" value={contactNo} onChange={e => setContactNo(e.target.value)} disabled={isSubmitting} />
                </div>
                <div className="form-group">
                  <label>Address</label>
                  <input type="text" placeholder="Customer address" value={address} onChange={e => setAddress(e.target.value)} disabled={isSubmitting} />
                </div>
              </div>

              <h4 style={{ margin: '20px 0 10px 0', fontSize: '0.9rem', color: 'var(--text-muted)' }}>Egg Cart</h4>
              
              <div style={{ backgroundColor: '#f8fafc', padding: '16px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                {lineItems.map((item, index) => (
                  <div key={item.id} style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', marginBottom: index !== lineItems.length - 1 ? '12px' : '0' }}>
                    <div className="form-group" style={{ flex: 2, marginBottom: 0 }}>
                      <label style={{ fontSize: '0.75rem' }}>Select Size</label>
                      <select value={item.grade} onChange={e => updateLineItem(item.id, 'grade', e.target.value)} disabled={isSubmitting}>
                        {item.grade === 'Mixed' && <option value="Mixed">Mixed</option>}
                        {SALE_GRADES.map((grade) => (
                          <option key={grade} value={grade}>{grade}</option>
                        ))}
                      </select>
                    </div>
                    
                    <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                      <label style={{ fontSize: '0.75rem' }}>Trays</label>
                      <input type="number" min="1" required value={item.quantity} onChange={e => updateLineItem(item.id, 'quantity', e.target.value)} disabled={isSubmitting} />
                    </div>
                    
                    <div className="form-group" style={{ flex: 1.2, marginBottom: 0 }}>
                      <label style={{ fontSize: '0.75rem' }}>Price/Tray (₱)</label>
                      <input type="number" step="0.01" min="0" required value={item.price} onChange={e => updateLineItem(item.id, 'price', e.target.value)} disabled={isSubmitting} />
                    </div>

                    <div style={{ flex: 1, textAlign: 'right', fontWeight: '500', paddingBottom: '10px' }}>
                      ₱{(item.quantity * item.price).toFixed(2)}
                    </div>
                    
                    <button type="button" className="action-btn delete" onClick={() => removeLineItem(item.id)} disabled={isSubmitting} style={{ paddingBottom: '10px', opacity: isSubmitting ? 0.5 : 1 }}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
                
                <button type="button" onClick={addLineItem} className="btn-secondary" disabled={isSubmitting} style={{ marginTop: '16px', fontSize: '0.75rem', padding: '6px 12px' }}>
                  <PlusCircle size={14} /> Add Another Size
                </button>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px' }}>
                <div className="form-group" style={{ width: '150px' }}>
                  <label style={{ fontSize: '0.75rem' }}>Discount (₱)</label>
                  <input type="number" min="0" step="0.01" value={discount} onChange={e => setDiscount(e.target.value)} disabled={isSubmitting} />
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', borderTop: '1px solid #e2e8f0', paddingTop: '24px', flexWrap: 'wrap', gap: '16px' }}>
                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500', whiteSpace: 'nowrap' }}>
                    <input type="checkbox" checked={isPaid} onChange={e => setIsPaid(e.target.checked)} disabled={isSubmitting} style={{ width: '18px', height: '18px', accentColor: 'var(--primary)' }} />
                    Full Paid
                  </label>
                  {!isPaid && (
                    <div className="form-group" style={{ marginBottom: 0, width: '130px' }}>
                      <input type="number" min="0" step="0.01" placeholder="Amount Paid" value={amountPaid} onChange={e => setAmountPaid(e.target.value)} disabled={isSubmitting} style={{ padding: '6px 12px' }} />
                    </div>
                  )}
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginLeft: 'auto' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Amount</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: '700', color: 'var(--text-main)' }}>₱{calculateTotal().toFixed(2)}</div>
                  </div>
                  <button type="submit" className="btn-primary" disabled={isSubmitting} style={{ padding: '12px 24px', fontSize: '1rem' }}>
                    {isSubmitting ? <Loader2 className="spin" size={20} /> : <CheckCircle2 size={20} />} 
                    {isSubmitting ? 'Processing...' : (editingId ? 'Update Sale' : 'Complete Sale')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;
