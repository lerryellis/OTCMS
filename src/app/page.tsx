'use client';
import { useEffect, useState } from 'react';

export default function Home() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  if (!mounted) return null;

  return (
    <>
      <div id="loading">
        <img src="/logo.png" alt="OverMed" />
        <div className="spinner"></div>
        <span className="load-label">Loading...</span>
      </div>
      <div id="notif-container"></div>

      {/* LOGIN */}
      <div id="login-screen">
        <div className="login-box">
          <div className="login-logo">
            <img src="/logo.png" alt="OverMed Pharmacy" style={{width:"200px",height:"auto",marginBottom:"8px"}} />
            <p>Pharmacy Management System</p>
          </div>
          <div id="login-error" className="alert alert-danger" style={{display:"none"}}></div>
          <div className="form-group"><label>Username</label><input type="text" id="login-user" placeholder="Enter username" /></div>
          <div className="form-group"><label>Password</label><input type="password" id="login-pass" placeholder="Enter password" /></div>
          <button className="btn btn-primary btn-block" id="login-btn">Sign In</button>
          <div id="demo-login-note" style={{display:"none",marginTop:"12px",background:"#fff3cd",border:"1px solid #ffc107",borderRadius:"8px",padding:"10px 12px",fontSize:"12px",color:"#856404"}}>
            🧪 <strong>Demo mode</strong> — Google Sheets not connected. Data resets on restart.<br/>
            Login: <code>admin / admin123</code>
          </div>
        </div>
      </div>

      {/* SIDEBAR OVERLAY (mobile) */}
      <div id="sidebar-overlay"></div>

      {/* APP */}
      <div id="app">
        <div className="sidebar" id="sidebar">
          <div className="sidebar-header">
            <img src="/logo.png" alt="OverMed Pharmacy" className="sidebar-logo" />
            <p id="sidebar-date"></p>
          </div>
          <nav className="sidebar-nav">
            <div className="nav-section">Main</div>
            <div className="nav-item active" data-view="dashboard"><span className="icon"><i data-lucide="layout-dashboard"></i></span>Dashboard</div>
            <div className="nav-item" data-view="pos"><span className="icon"><i data-lucide="scan-barcode"></i></span>Point of Sale</div>
            <div className="nav-section">Inventory</div>
            <div className="nav-item" data-view="inventory"><span className="icon"><i data-lucide="package"></i></span>Medicines<span className="nav-badge" id="low-stock-badge" style={{display:"none"}}>0</span></div>
            <div className="nav-item" data-view="expiry"><span className="icon"><i data-lucide="calendar-clock"></i></span>Expiry Tracker<span className="nav-badge" id="expiry-badge" style={{display:"none"}}>0</span></div>
            <div className="nav-section">Finance</div>
            <div className="nav-item" data-view="sales"><span className="icon"><i data-lucide="receipt"></i></span>Sales History</div>
            <div className="nav-item" data-view="expenses"><span className="icon"><i data-lucide="wallet"></i></span>Expenses</div>
            <div className="nav-item" data-view="purchases"><span className="icon"><i data-lucide="shopping-cart"></i></span>Purchases</div>
            <div className="nav-item" data-view="returns"><span className="icon"><i data-lucide="undo-2"></i></span>Returns</div>
            <div className="nav-item" data-view="customers"><span className="icon"><i data-lucide="users"></i></span>Credit / Debt</div>
            <div className="nav-section">Management</div>
            <div className="nav-item" data-view="suppliers"><span className="icon"><i data-lucide="truck"></i></span>Suppliers</div>
            <div className="nav-item staff-hidden" data-view="staff"><span className="icon"><i data-lucide="user-cog"></i></span>Staff</div>
            <div className="nav-item" data-view="reports"><span className="icon"><i data-lucide="bar-chart-2"></i></span>Reports</div>
          </nav>
          <div className="sidebar-footer">
            <div className="user-info">
              <div className="user-avatar" id="user-avatar">A</div>
              <div>
                <div className="user-name" id="user-name">Admin</div>
                <div className="user-role" id="user-role">Administrator</div>
              </div>
            </div>
            <button className="btn btn-secondary btn-sm" style={{width:"100%",marginTop:"10px"}} id="logout-btn">Logout</button>
          </div>
        </div>
        <div className="main">
          <div className="topbar">
            <div style={{display:"flex",alignItems:"center",gap:"12px"}}>
              <button id="sidebar-toggle" className="sidebar-toggle-btn" aria-label="Menu">
                <i data-lucide="menu"></i>
              </button>
              <h1 id="page-title">Dashboard</h1>
            </div>
            <div className="topbar-actions" id="topbar-actions"></div>
          </div>
          <div className="content" id="content">
            <div className="empty-state"><div className="icon">⏳</div><p>Loading...</p></div>
          </div>
        </div>
      </div>

      {/* MODAL */}
      <div className="modal-overlay" id="modal">
        <div className="modal">
          <div className="modal-header">
            <h3 id="modal-title">Modal</h3>
            <button className="modal-close" id="modal-close-btn">✕</button>
          </div>
          <div className="modal-body" id="modal-body"></div>
          <div className="modal-footer" id="modal-footer"></div>
        </div>
      </div>
    </>
  );
}
