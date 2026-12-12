
import { useState } from "react";
import { registerPlugin, Capacitor } from "@capacitor/core";
import type { Transaction } from "../App";
import { supabase } from "../lib/supabase";

interface Props {
  transactions: Transaction[];
  onLogout: () => void;
  userEmail: string;
}

interface PdfExportPlugin {
  exportPdf(options: {
    transactions: Transaction[];
    fromDate: string;
    toDate: string;
  }): Promise<void>;
}

const PdfExport = registerPlugin<PdfExportPlugin>("PdfExport");

function formatBDT(amount: number) {
  return "৳" + amount.toLocaleString("bn-BD");
}

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/*
 * WEB VERSION PDF EXPORT
 *
 * এই function আগের মতোই রাখা হয়েছে।
 * Web browser-এ window.print() ব্যবহার করবে।
 */
function exportTransactionsToPdf(
  transactions: Transaction[],
  fromDate: string,
  toDate: string
) {
  const filteredTransactions = transactions.filter((t) => {
    return t.date >= fromDate && t.date <= toDate;
  });

  const totalIncome = filteredTransactions
    .filter((t) => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filteredTransactions
    .filter((t) => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = totalIncome - totalExpense;

  const sortedTransactions = [...filteredTransactions].sort(
    (a, b) => {
      const dateA = new Date(
        `${a.date}T${a.time || "00:00"}`
      ).getTime();

      const dateB = new Date(
        `${b.date}T${b.time || "00:00"}`
      ).getTime();

      return dateB - dateA;
    }
  );

  const rows = sortedTransactions
    .map(
      (t, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${formatDate(t.date)}</td>
          <td>${escapeHtml(t.category)}</td>
          <td>${escapeHtml(t.note || "—")}</td>
          <td>${t.type === "income" ? "আয়" : "ব্যয়"}</td>
          <td class="amount ${t.type}">
            ${t.type === "income" ? "+" : "−"}${formatBDT(t.amount)}
          </td>
        </tr>
      `
    )
    .join("");

  const printWindow = window.open(
    "",
    "_blank",
    "width=900,height=700"
  );

  if (!printWindow) {
    window.alert(
      "PDF তৈরি করতে পপ-আপ অনুমতি দিন।"
    );
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html lang="bn">
    <head>
      <meta charset="UTF-8">
      <title>লেনদেনের রিপোর্ট</title>

      <style>
        @page {
          size: A4;
          margin: 14mm;
        }

        * {
          box-sizing: border-box;
        }

        body {
          font-family:
            "Noto Sans Bengali",
            "Noto Sans",
            Arial,
            sans-serif;
          color: #0f172a;
          margin: 0;
        }

        h1 {
          margin: 0;
          font-size: 24px;
          color: #0f766e;
        }

        .subtitle {
          color: #64748b;
          margin: 5px 0 18px;
          font-size: 13px;
        }

        .brand {
          border-bottom: 2px solid #0f766e;
          padding-bottom: 12px;
          margin-bottom: 16px;
        }

        .summary {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 10px;
          margin-bottom: 18px;
        }

        .card {
          border: 1px solid #e2e8f0;
          border-radius: 10px;
          padding: 10px 12px;
        }

        .label {
          font-size: 11px;
          color: #64748b;
        }

        .value {
          font-size: 17px;
          font-weight: 700;
          margin-top: 3px;
        }

        .income {
          color: #059669;
        }

        .expense {
          color: #e11d48;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10.5px;
        }

        th {
          background: #f0fdfa;
          color: #115e59;
          text-align: left;
        }

        th,
        td {
          border: 1px solid #cbd5e1;
          padding: 7px 6px;
          vertical-align: top;
        }

        .amount {
          text-align: right;
          font-weight: 700;
          white-space: nowrap;
        }

        .footer {
          margin-top: 20px;
          padding-top: 10px;
          border-top: 1px solid #e2e8f0;
          font-size: 11px;
          color: #64748b;
          display: flex;
          justify-content: space-between;
        }
      </style>
    </head>

    <body>
      <div class="brand">
        <h1>আমার হিসাব — লেনদেনের রিপোর্ট</h1>

        <div class="subtitle">
          ${formatDate(fromDate)} থেকে ${formatDate(toDate)}
        </div>
      </div>

      <div class="summary">
        <div class="card">
          <div class="label">মোট ব্যালেন্স</div>
          <div class="value">
            ${formatBDT(balance)}
          </div>
        </div>

        <div class="card">
          <div class="label">মোট আয়</div>
          <div class="value income">
            ${formatBDT(totalIncome)}
          </div>
        </div>

        <div class="card">
          <div class="label">মোট ব্যয়</div>
          <div class="value expense">
            ${formatBDT(totalExpense)}
          </div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>তারিখ</th>
            <th>ক্যাটাগরি</th>
            <th>বিবরণ</th>
            <th>ধরন</th>
            <th>পরিমাণ</th>
          </tr>
        </thead>

        <tbody>
          ${
            rows ||
            `
              <tr>
                <td colspan="6" style="text-align:center">
                  এই তারিখের মধ্যে কোনো লেনদেন নেই
                </td>
              </tr>
            `
          }
        </tbody>
      </table>

      <div class="footer">
        <span>
          App Developed by ARIFIN MAHMUD
        </span>

        <span>v1.0.0</span>
      </div>

      <script>
        window.onload = function () {
          setTimeout(function () {
            window.print();
          }, 300);
        };

        window.onafterprint = function () {
          window.close();
        };
      </script>
    </body>
    </html>
  `);

  printWindow.document.close();
}

export default function Settings({
  transactions,
  onLogout,
  userEmail,
}: Props) {
  const [currency, setCurrency] =
    useState("BDT");

  const [notifications, setNotifications] =
    useState(true);

  const [darkMode, setDarkMode] =
    useState(false);

  const [budget, setBudget] =
    useState("30000");

  // PDF date states
  const [showExportOptions, setShowExportOptions] =
    useState(false);

  const [fromDate, setFromDate] =
    useState("");

  const [toDate, setToDate] =
    useState("");

  // Password change states
  const [showPasswordChange, setShowPasswordChange] =
    useState(false);

  const [newPassword, setNewPassword] =
    useState("");

  const [confirmPassword, setConfirmPassword] =
    useState("");

  const [changingPassword, setChangingPassword] =
    useState(false);

  async function handleChangePassword() {
    if (!newPassword || !confirmPassword) {
      window.alert(
        "দয়া করে সবগুলো ঘর পূরণ করুন।"
      );
      return;
    }

    if (newPassword.length < 6) {
      window.alert(
        "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      window.alert(
        "নতুন পাসওয়ার্ড এবং নিশ্চিত পাসওয়ার্ড মিলছে না।"
      );
      return;
    }

    setChangingPassword(true);

    const { error } =
      await supabase.auth.updateUser({
        password: newPassword,
      });

    setChangingPassword(false);

    if (error) {
      window.alert(
        "পাসওয়ার্ড পরিবর্তন করা যায়নি।\n" +
        error.message
      );
      return;
    }

    window.alert(
      "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।"
    );

    setNewPassword("");
    setConfirmPassword("");
    setShowPasswordChange(false);
  }

  async function handleExportPdf() {
    if (!fromDate || !toDate) {
      window.alert(
        "দয়া করে শুরু এবং শেষের তারিখ নির্বাচন করুন।"
      );
      return;
    }

    if (fromDate > toDate) {
      window.alert(
        "শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।"
      );
      return;
    }

    /*
     * ANDROID APP
     *
     * Android app হলে native PdfExport plugin ব্যবহার হবে।
     * এতে browser/Chrome/window.print() ব্যবহার হবে না।
     */
    if (Capacitor.isNativePlatform()) {
      try {
        await PdfExport.exportPdf({
          transactions,
          fromDate,
          toDate,
        });

        setShowExportOptions(false);
      } catch (error) {
        console.error("Native PDF export error:", error);

        window.alert(
          "PDF তৈরি করা যায়নি। আবার চেষ্টা করুন।"
        );
      }

      return;
    }

    /*
     * WEB VERSION
     *
     * Web browser-এ আগের PDF export-ই থাকবে।
     */
    exportTransactionsToPdf(
      transactions,
      fromDate,
      toDate
    );

    setShowExportOptions(false);
  }

  return (
    <div className="flex flex-col">

      {/* Header */}
      <div className="bg-teal-600 px-5 pt-12 pb-6 rounded-b-3xl">
        <h1 className="text-white text-xl font-semibold">
          সেটিংস
        </h1>

        <p className="text-teal-100 text-sm mt-1">
          অ্যাপ কাস্টমাইজ করুন
        </p>
      </div>

      <div className="px-5 pt-5 flex flex-col gap-4">

        {/* Profile */}
        <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-teal-100 flex items-center justify-center text-2xl">
            👤
          </div>

          <div>
            <p className="text-slate-800 font-semibold">
              আমার অ্যাকাউন্ট
            </p>

            <p className="text-slate-400 text-sm">
              {userEmail}
            </p>
          </div>
        </div>

        {/* Data */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">

          <p className="text-slate-700 font-semibold text-sm px-4 pt-4 pb-2">
            ডেটা ব্যবস্থাপনা
          </p>

          <ActionRow
            icon="📄"
            label="PDF হিসেবে ডেটা এক্সপোর্ট করুন"
            color="text-slate-700"
            onClick={() =>
              setShowExportOptions(
                !showExportOptions
              )
            }
          />

          {showExportOptions && (
            <div className="px-4 pb-4">

              <div className="h-px bg-slate-100 mb-4" />

              <p className="text-slate-600 text-sm mb-3">
                কোন সময়ের ডেটা PDF করতে চান?
              </p>

              <label className="block text-slate-600 text-sm mb-2">
                শুরু তারিখ
              </label>

              <input
                type="date"
                value={fromDate}
                onChange={(e) =>
                  setFromDate(e.target.value)
                }
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500 text-sm"
              />

              <label className="block text-slate-600 text-sm mb-2 mt-3">
                শেষ তারিখ
              </label>

              <input
                type="date"
                value={toDate}
                onChange={(e) =>
                  setToDate(e.target.value)
                }
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500 text-sm"
              />

              <button
                onClick={handleExportPdf}
                className="w-full mt-4 py-3 rounded-xl bg-teal-600 text-white font-semibold text-sm active:scale-95 transition-transform"
              >
                📄 PDF এক্সপোর্ট করুন
              </button>

            </div>
          )}

          <Divider />

          <ActionRow
            icon="🔄"
            label="ডেটা ব্যাকআপ করুন"
            color="text-slate-700"
          />
        </div>

        {/* App info */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">

          <p className="text-slate-700 font-semibold text-sm px-4 pt-4 pb-2">
            অ্যাপ সম্পর্কে
          </p>

          <div className="flex items-center gap-3 px-4 py-3">
            <span className="text-xl">
              ℹ️
            </span>

            <span className="text-slate-700 text-sm flex-1">
              সংস্করণ
            </span>

            <span className="text-slate-400 text-sm">
              v1.0.0
            </span>
          </div>

          <div className="flex items-center gap-3 px-4 py-3">
            <span className="text-xl">
              👨‍💻
            </span>

            <span className="text-slate-700 text-sm flex-1">
              Developed by
            </span>

            <span className="text-teal-600 text-sm font-semibold">
              ARIFIN MAHMUD
            </span>
          </div>
        </div>

        {/* Password Change */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">

          <ActionRow
            icon="🔑"
            label="পাসওয়ার্ড পরিবর্তন করুন"
            color="text-slate-700"
            onClick={() =>
              setShowPasswordChange(
                !showPasswordChange
              )
            }
          />

          {showPasswordChange && (
            <div className="px-4 pb-4">

              <div className="h-px bg-slate-100 mb-4" />

              <label className="block text-slate-600 text-sm mb-2">
                নতুন পাসওয়ার্ড
              </label>

              <input
                type="password"
                value={newPassword}
                onChange={(e) =>
                  setNewPassword(e.target.value)
                }
                placeholder="নতুন পাসওয়ার্ড লিখুন"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500 text-sm"
              />

              <label className="block text-slate-600 text-sm mb-2 mt-3">
                নতুন পাসওয়ার্ড আবার লিখুন
              </label>

              <input
                type="password"
                value={confirmPassword}
                onChange={(e) =>
                  setConfirmPassword(e.target.value)
                }
                placeholder="পাসওয়ার্ড নিশ্চিত করুন"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 outline-none focus:border-teal-500 text-sm"
              />

              <button
                onClick={handleChangePassword}
                disabled={changingPassword}
                className="w-full mt-4 py-3 rounded-xl bg-teal-600 text-white font-semibold text-sm active:scale-95 transition-transform disabled:opacity-60"
              >
                {changingPassword
                  ? "পরিবর্তন হচ্ছে..."
                  : "পাসওয়ার্ড পরিবর্তন করুন"}
              </button>

            </div>
          )}
        </div>

        {/* Logout */}
        <button
          onClick={onLogout}
          className="w-full py-4 rounded-2xl border-2 border-rose-200 text-rose-500 font-semibold text-sm active:scale-95 transition-transform"
        >
          লগ আউট করুন
        </button>
      </div>

      <div className="h-6" />
    </div>
  );
}

function Toggle({
  value,
  onChange,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <button
      onClick={() => onChange(!value)}
      className={`relative w-11 h-6 rounded-full transition-colors ${
        value
          ? "bg-teal-500"
          : "bg-slate-200"
      }`}
    >
      <span
        className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
          value
            ? "translate-x-5.5"
            : "translate-x-0.5"
        }`}
      />
    </button>
  );
}

function SettingRow({
  icon,
  label,
  right,
}: {
  icon: string;
  label: string;
  right: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">

      <span className="text-xl">
        {icon}
      </span>

      <span className="text-slate-700 text-sm flex-1">
        {label}
      </span>

      {right}
    </div>
  );
}

function ActionRow({
  icon,
  label,
  color,
  onClick,
}: {
  icon: string;
  label: string;
  color: string;
  onClick?: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3 px-4 py-3 w-full text-left active:bg-slate-50 transition-colors"
    >
      <span className="text-xl">
        {icon}
      </span>

      <span
        className={`${color} text-sm flex-1`}
      >
        {label}
      </span>

      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="#cbd5e1"
        strokeWidth={2}
        className="w-4 h-4"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 5l7 7-7 7"
        />
      </svg>
    </button>
  );
}

function Divider() {
  return (
    <div className="h-px bg-slate-100 mx-4" />
  );
}

