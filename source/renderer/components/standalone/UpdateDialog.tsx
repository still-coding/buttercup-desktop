import React, { useCallback } from "react";
import styled from "styled-components";
import { useState as useHookState } from "@hookstate/core";
import { Button, Card, Classes, Dialog, Intent } from "@blueprintjs/core";
import { muteCurrentUpdate, startCurrentUpdate } from "../../services/update";
import { CURRENT_UPDATE, SHOW_UPDATE_DIALOG } from "../../state/update";
import { t } from "../../../shared/i18n/trans";

const ReleaseHeading = styled.h2`
    margin-top: 0px;
`;
const ReleaseNotes = styled.div`
    white-space: pre-wrap;
`;

// Release notes are HTML from the release page: show their text only, never
// markup (audit 2026-12-08, finding 3). DOMParser runs no scripts.
function htmlToText(html: unknown): string {
    if (typeof html !== "string") return "";
    return new DOMParser().parseFromString(html, "text/html").body.textContent || "";
}

function releaseNotesText(notes: unknown): string {
    if (Array.isArray(notes)) {
        return notes
            .map(item => `${item?.version ?? ""}\n${htmlToText(item?.note)}`.trim())
            .join("\n\n");
    }
    return htmlToText(notes);
}

export function UpdateDialog() {
    const showDialogState = useHookState(SHOW_UPDATE_DIALOG);
    const currentUpdateState = useHookState(CURRENT_UPDATE);
    const currentUpdate = currentUpdateState.get();
    const version = currentUpdate ? currentUpdate.version : null;
    const close = useCallback(() => {
        showDialogState.set(false);
        currentUpdateState.set(null);
        muteCurrentUpdate();
    }, []);
    const update = useCallback(() => {
        showDialogState.set(false);
        startCurrentUpdate();
    }, []);
    return (
        <Dialog isOpen={showDialogState.get() && !!currentUpdateState.get()} onClose={close}>
            <div className={Classes.DIALOG_HEADER}>{t("update.dialog.title", { version })}</div>
            <div className={Classes.DIALOG_BODY}>
                {currentUpdate && (
                    <ReleaseHeading>{htmlToText(currentUpdate.releaseName)}</ReleaseHeading>
                )}
                {currentUpdate && (
                    <Card>
                        <ReleaseNotes>{releaseNotesText(currentUpdate.releaseNotes)}</ReleaseNotes>
                    </Card>
                )}
            </div>
            <div className={Classes.DIALOG_FOOTER}>
                <div className={Classes.DIALOG_FOOTER_ACTIONS}>
                    <Button
                        intent={Intent.PRIMARY}
                        onClick={update}
                        title={t("update.dialog.update-button-title")}
                    >
                        {t("update.dialog.update-button")}
                    </Button>
                    <Button
                        onClick={close}
                        title={t("update.dialog.close-button-title")}
                    >
                        {t("update.dialog.close-button")}
                    </Button>
                </div>
            </div>
        </Dialog>
    );
}
