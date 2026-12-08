
import React, { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, Activity, Users } from 'lucide-react';

import { dataService } from '../services/dataService';
import { AuditLog } from '../types';

// MSJ-386 (zero dead-ends) + rule "never show invented numbers": this page used to show made-up audits,
// compliance rates, reports, playbooks and uptime figures, with cards that looked clickable and did nothing,
// and a "Clear Logs" button that only emptied a browser key. Only the real activity log (audit_logs) stays.
export const AuditManagement: React.FC = () => {
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [logsError, setLogsError] = useState('');

  useEffect(() => {
    dataService.getAuditLogs().then(setAuditLogs).catch((e) => setLogsError(e instanceof Error ? e.message : String(e)));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-6 py-12">
      <div className="mb-6 md:mb-10">
        <h2 className="text-3xl md:text-4xl font-serif font-bold text-slate-900 mb-2">Audit & Compliance</h2>
        <p className="text-sm md:text-base text-slate-600">Every recorded AI and system action, newest first (last 200). Audit reports and action plans are not available yet.</p>
      </div>
          <div className="bg-white rounded-[40px] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center">
              <h3 className="text-xl font-bold">AI & System Activity Logs</h3>
            </div>
            <div className="p-4 md:p-8">
              {logsError && <p role="alert" className="text-sm text-rose-600 mb-4">{logsError}</p>}
              {auditLogs.length > 0 ? (
                <div className="space-y-3 md:space-y-4">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="p-4 md:p-6 bg-slate-50 rounded-2xl md:rounded-3xl border border-slate-100 flex items-start gap-4 md:gap-6">
                      <div className={`w-10 h-10 md:w-12 md:h-12 rounded-xl md:rounded-2xl flex items-center justify-center shrink-0 ${
                        log.status === 'success' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'
                      }`}>
                        {log.status === 'success' ? <CheckCircle2 className="w-5 h-5 md:w-6 md:h-6" /> : <AlertTriangle className="w-5 h-5 md:w-6 md:h-6" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col md:flex-row justify-between items-start mb-2 gap-1">
                          <div>
                            <span className="text-[9px] md:text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                              {log.action}
                            </span>
                            <h4 className="font-bold text-slate-900 text-sm md:text-base truncate">{log.details}</h4>
                          </div>
                          <span className="text-[9px] md:text-[10px] font-bold text-slate-400">
                            {new Date(log.timestamp).toLocaleString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[9px] md:text-[10px] font-bold text-slate-500">
                          <Users className="w-3 h-3" />
                          User ID: {log.userId || 'System'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-24 bg-slate-50 rounded-[32px] border border-dashed border-slate-200">
                  <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-6 text-slate-300">
                    <Activity className="w-8 h-8" />
                  </div>
                  <p className="text-slate-500 font-medium">No system activity recorded yet.</p>
                </div>
              )}
            </div>
          </div>

    </div>
  );
};
