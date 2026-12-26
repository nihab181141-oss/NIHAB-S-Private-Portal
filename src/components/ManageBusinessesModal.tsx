/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  X,
  Plus,
  Pencil,
  Trash2,
  Link2,
  Check,
  Loader2,
  Layers,
  Image as ImageIcon,
  RotateCcw,
} from "lucide-react";
import {
  BusinessDefinition,
  BusinessLogoBadge,
  LogoBgMode,
  LogoFitMode,
  generateShortCode,
  upsertBusiness,
  removeBusiness,
  resolvePostImageUrl,
  getBusinessLogoStyle,
  setBusinessLogoStyle,
} from "../config/businesses";

interface ManageBusinessesModalProps {
  isOpen: boolean;
  businesses: BusinessDefinition[];
  selectedFilter: string;
  onClose: () => void;
  onShowAllCombined: () => void;
  onBusinessSaved: (biz: BusinessDefinition, isNew: boolean) => void;
  onBusinessDeleted: (deletedId: string, remaining: BusinessDefinition[]) => void;
}

export default function ManageBusinessesModal({
  isOpen,
  businesses,
  selectedFilter,
  onClose,
  onShowAllCombined,
  onBusinessSaved,
  onBusinessDeleted,
}: ManageBusinessesModalProps) {
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [name, setName] = useState("");
  const [shortCode, setShortCode] = useState("");
  const [logoInput, setLogoInput] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [logoBg, setLogoBg] = useState<LogoBgMode>("auto");
  const [logoFit, setLogoFit] = useState<LogoFitMode>("auto");
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null);
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setName("");
    setShortCode("");
    setLogoInput("");
    setPreviewUrl("");
    setLogoBg("auto");
    setLogoFit("auto");
    setErrorMsg(null);
    setStatusMsg(null);
    setResolving(false);
    setSaving(false);
  };

  const openNewForm = () => {
    resetForm();
    setEditingId("new");
  };

  const openEditForm = (biz: BusinessDefinition) => {
    resetForm();
    setEditingId(biz.id);
    setName(biz.name);
    setShortCode(biz.shortCode);
    setLogoInput(biz.logoUrl || "");
    setPreviewUrl(biz.logoUrl || "");
    const pref = getBusinessLogoStyle(biz.id);
    setLogoBg(pref.bg);
    setLogoFit(pref.fit);
  };

  const handleResolvePreview = async (raw?: string) => {
    const target = (raw ?? logoInput).trim();
    setErrorMsg(null);
    setStatusMsg(null);
    if (!target) {
      setPreviewUrl("");
      return "";
    }

    setResolving(true);
    try {
      const directUrl = await resolvePostImageUrl(target);
      setPreviewUrl(directUrl);
      setLogoInput(directUrl);
      setStatusMsg("Logo link verified.");
      return directUrl;
    } catch (err: any) {
      setPreviewUrl("");
      setErrorMsg(err?.message || "Could not load that image link.");
      return null;
    } finally {
      setResolving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setErrorMsg("Please enter a business name.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      let finalLogo = "";
      if (logoInput.trim()) {
        // Resolve PostImage page links to direct i.postimg.cc image URLs automatically
        finalLogo = await resolvePostImageUrl(logoInput.trim());
        setLogoInput(finalLogo);
        setPreviewUrl(finalLogo);
      }

      const isNew = editingId === "new";
      const saved = upsertBusiness({
        id: isNew ? undefined : editingId || undefined,
        name: cleanName,
        shortCode: shortCode.trim() || generateShortCode(cleanName),
        logoUrl: finalLogo || undefined,
      });
      setBusinessLogoStyle(saved.id, { bg: logoBg, fit: logoFit });

      onBusinessSaved(saved, isNew);
      setEditingId(null);
      resetForm();
    } catch (err: any) {
      setErrorMsg(
        err?.message ||
          "Could not resolve that PostImage link. Try pasting the Direct Link (i.postimg.cc)."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (biz: BusinessDefinition) => {
    if (businesses.length <= 1) {
      setErrorMsg("Keep at least one business in your portfolio.");
      return;
    }
    if (
      !window.confirm(
        `Remove "${biz.name}" from your business list? Existing financial logs will remain safely in your history.`
      )
    ) {
      return;
    }
    const remaining = removeBusiness(biz.id);
    if (editingId === biz.id) {
      setEditingId(null);
      resetForm();
    }
    onBusinessDeleted(biz.id, remaining);
  };

  const draftPreviewBiz: BusinessDefinition = {
    id: editingId && editingId !== "new" ? editingId : "draft",
    name: name.trim() || "New Business",
    shortCode: (shortCode.trim() || generateShortCode(name || "New Business")).slice(0, 4),
    tagline: previewUrl ? "Brand active" : "Logo pending",
    logoUrl: previewUrl || undefined,
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="manage-businesses-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/45 backdrop-blur-[2px]"
          />

          {/* Modal Sheet */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full sm:max-w-[560px] max-h-[90vh] bg-card text-ink rounded-t-[28px] sm:rounded-[28px] shadow-[var(--shadow-dock)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-divider shrink-0">
              <div className="min-w-0">
                <h2
                  id="manage-businesses-title"
                  className="text-[19px] font-semibold tracking-tight text-ink truncate"
                >
                  Manage Businesses
                </h2>
                <p className="text-xs text-ink-secondary mt-0.5">
                  Add a new brand or edit names and PostImage logos.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-9 h-9 rounded-full bg-sage-soft hover:bg-sage text-ink flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X size={17} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-4 custom-scrollbar">
              {/* Quick switch back to All Combined when filtered */}
              {selectedFilter !== "all" && editingId === null && (
                <button
                  type="button"
                  onClick={() => {
                    onShowAllCombined();
                    onClose();
                  }}
                  className="w-full p-3.5 rounded-2xl bg-sage-soft hover:bg-sage text-ink flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 text-sm font-semibold">
                    <Layers size={16} />
                    Show All Businesses Combined
                  </span>
                  <span className="text-xs text-ink-secondary font-medium">View</span>
                </button>
              )}

              {/* Editor Form (Add or Edit) */}
              {editingId !== null ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {editingId === "new" ? "Add New Business" : "Edit Business"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        resetForm();
                      }}
                      className="text-xs font-medium text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      Back to list
                    </button>
                  </div>

                  {/* Live Preview Card */}
                  <div className="os-card-sage-soft p-4 space-y-3">
                    <div className="flex items-center gap-3.5">
                      <BusinessLogoBadge
                        business={draftPreviewBiz}
                        size="lg"
                        bgOverride={logoBg}
                        fitOverride={logoFit}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-ink truncate">
                          {draftPreviewBiz.name}
                        </div>
                        <div className="text-xs text-ink-secondary mt-0.5 truncate">
                          {previewUrl
                            ? "Hosted logo preview active"
                            : `Text mark "${draftPreviewBiz.shortCode}" shown until logo is added`}
                        </div>
                      </div>
                    </div>

                    {previewUrl && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-divider/70">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-ink-secondary">Backdrop:</span>
                          {(["auto", "light", "dark"] as LogoBgMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setLogoBg(mode)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold capitalize cursor-pointer transition-colors ${
                                logoBg === mode
                                  ? "bg-nav text-white"
                                  : "bg-card text-ink-secondary hover:text-ink"
                              }`}
                            >
                              {mode === "auto" ? "Neutral" : mode}
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-medium text-ink-secondary">Fit:</span>
                          {(["contain", "cover"] as LogoFitMode[]).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setLogoFit(mode)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors ${
                                logoFit === mode || (logoFit === "auto" && mode === "contain")
                                  ? "bg-nav text-white"
                                  : "bg-card text-ink-secondary hover:text-ink"
                              }`}
                            >
                              {mode === "contain" ? "Fit" : "Fill"}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3">
                    <div className="min-[420px]:col-span-2 space-y-1.5">
                      <label className="block text-xs font-medium text-ink-secondary">
                        Business Name
                      </label>
                      <input
                        type="text"
                        required
                        autoFocus
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Floraxen Labs"
                        className="os-input w-full py-2.5 px-3.5 text-sm font-medium"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="block text-xs font-medium text-ink-secondary">
                        Text Mark
                      </label>
                      <input
                        type="text"
                        maxLength={4}
                        value={shortCode}
                        onChange={(e) => setShortCode(e.target.value.toUpperCase())}
                        placeholder={generateShortCode(name || "BZ")}
                        className="os-input w-full py-2.5 px-3.5 text-sm font-semibold uppercase tracking-wider"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-ink-secondary flex items-center gap-1.5">
                        <Link2 size={13} />
                        Logo Link (PostImage URL)
                      </label>
                      {logoInput && (
                        <button
                          type="button"
                          onClick={() => {
                            setLogoInput("");
                            setPreviewUrl("");
                            setErrorMsg(null);
                            setStatusMsg(null);
                          }}
                          className="text-[11px] font-medium text-ink-secondary hover:text-negative inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw size={11} />
                          Remove logo
                        </button>
                      )}
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={logoInput}
                        onChange={(e) => {
                          setLogoInput(e.target.value);
                          setErrorMsg(null);
                          setStatusMsg(null);
                        }}
                        onBlur={() => {
                          if (logoInput.trim() && logoInput.trim() !== previewUrl) {
                            void handleResolvePreview(logoInput);
                          }
                        }}
                        placeholder="https://postimg.cc/... or https://i.postimg.cc/..."
                        className="os-input flex-1 min-w-0 py-2.5 px-3.5 text-sm"
                      />
                      <button
                        type="button"
                        disabled={resolving || !logoInput.trim()}
                        onClick={() => void handleResolvePreview()}
                        className="px-3.5 py-2.5 rounded-2xl bg-sage hover:bg-sage-hover text-ink text-xs font-semibold shrink-0 cursor-pointer transition-colors disabled:opacity-50 inline-flex items-center gap-1.5"
                      >
                        {resolving ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : (
                          <ImageIcon size={13} />
                        )}
                        <span>Preview</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-ink-muted leading-relaxed">
                      Paste a PostImage share link (<span className="font-medium">postimg.cc/...</span>) or Direct Link (<span className="font-medium">i.postimg.cc/...</span>) — it resolves automatically.
                    </p>
                  </div>

                  {errorMsg && (
                    <div className="text-xs font-medium text-negative bg-negative-bg px-3.5 py-2.5 rounded-2xl">
                      {errorMsg}
                    </div>
                  )}

                  {statusMsg && !errorMsg && (
                    <div className="text-xs font-medium text-positive bg-positive-bg px-3.5 py-2.5 rounded-2xl inline-flex items-center gap-1.5">
                      <Check size={13} />
                      <span>{statusMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2.5 pt-2">
                    <button
                      type="submit"
                      disabled={saving || resolving}
                      className="os-btn-primary flex-1 py-3 px-4 text-sm font-semibold cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
                    >
                      {saving && <Loader2 size={15} className="animate-spin" />}
                      <span>
                        {editingId === "new" ? "Add Business" : "Save Changes"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        resetForm();
                      }}
                      className="px-4 py-3 rounded-2xl bg-sage-soft hover:bg-sage text-ink text-sm font-medium cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  {/* Existing Businesses List */}
                  <div className="space-y-2.5">
                    {businesses.map((biz) => (
                      <div
                        key={biz.id}
                        className="os-row-sage px-3.5 sm:px-4 py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <BusinessLogoBadge business={biz} size="md" />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-ink truncate">
                              {biz.name}
                            </div>
                            <div className="text-[11px] text-ink-secondary truncate">
                              {biz.logoUrl
                                ? "PostImage logo linked"
                                : `Text badge (${biz.shortCode})`}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(biz)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card hover:bg-sage text-ink text-xs font-semibold cursor-pointer transition-colors"
                          >
                            <Pencil size={12} />
                            <span>Edit</span>
                          </button>
                          {businesses.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleDelete(biz)}
                              aria-label={`Remove ${biz.name}`}
                              className="p-2 rounded-xl text-ink-muted hover:text-negative hover:bg-negative-bg cursor-pointer transition-colors"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {errorMsg && (
                    <div className="text-xs font-medium text-negative bg-negative-bg px-3.5 py-2.5 rounded-2xl">
                      {errorMsg}
                    </div>
                  )}

                  {/* Add New Business CTA */}
                  <button
                    type="button"
                    onClick={openNewForm}
                    className="os-btn-primary w-full py-3.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Plus size={16} strokeWidth={2.4} />
                    <span>Add New Business</span>
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
