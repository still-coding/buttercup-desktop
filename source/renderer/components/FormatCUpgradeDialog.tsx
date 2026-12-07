import React, { useCallback, useEffect, useState } from "react";
import {
    Button,
    Callout,
    Classes,
    Dialog,
    FormGroup,
    InputGroup,
    Intent,
    Radio,
    RadioGroup
} from "@blueprintjs/core";
import { t } from "../../shared/i18n/trans";
import { FORMAT_C_WEAK_BACKUP_DAYS } from "../../shared/symbols";

export type FormatCProfile = "standard" | "mobile";

export interface FormatCUpgradeDialogProps {
    open: boolean;
    onClose: () => void;
    onUpgrade: (password: string, profile: FormatCProfile) => Promise<boolean>;
}

export function FormatCUpgradeDialog(props: FormatCUpgradeDialogProps) {
    const { open, onClose, onUpgrade } = props;
    const [password, setPassword] = useState("");
    const [profile, setProfile] = useState<FormatCProfile>("mobile");
    const [working, setWorking] = useState(false);
    useEffect(() => {
        // Never keep the password around between openings
        if (!open) {
            setPassword("");
            setWorking(false);
        }
    }, [open]);
    const submit = useCallback(async () => {
        if (!password || working) return;
        setWorking(true);
        const ok = await onUpgrade(password, profile);
        setPassword("");
        setWorking(false);
        if (ok) onClose();
    }, [password, profile, working, onUpgrade, onClose]);
    return (
        <Dialog
            isOpen={open}
            onClose={() => !working && onClose()}
            title={t("format-c.dialog.title")}
        >
            <div className={Classes.DIALOG_BODY}>
                <p
                    dangerouslySetInnerHTML={{
                        __html: t("format-c.dialog.intro", { days: FORMAT_C_WEAK_BACKUP_DAYS })
                    }}
                />
                <Callout
                    intent={Intent.WARNING}
                    icon="mobile-phone"
                    title={t("format-c.dialog.mobile-warning-title")}
                >
                    {t("format-c.dialog.mobile-warning")}
                </Callout>
                <FormGroup label={t("format-c.dialog.profile-label")} style={{ marginTop: 16 }}>
                    <RadioGroup
                        onChange={(evt: React.FormEvent<HTMLInputElement>) =>
                            setProfile(evt.currentTarget.value as FormatCProfile)
                        }
                        selectedValue={profile}
                    >
                        <Radio label={t("format-c.dialog.profile-mobile")} value="mobile" />
                        <Radio label={t("format-c.dialog.profile-standard")} value="standard" />
                    </RadioGroup>
                </FormGroup>
                <FormGroup
                    label={t("format-c.dialog.password-label")}
                    helperText={t("format-c.dialog.password-helper")}
                >
                    <InputGroup
                        type="password"
                        autoFocus
                        disabled={working}
                        value={password}
                        onChange={(evt: React.ChangeEvent<HTMLInputElement>) =>
                            setPassword(evt.target.value)
                        }
                        onKeyDown={(evt: React.KeyboardEvent) => {
                            if (evt.key === "Enter") submit();
                        }}
                    />
                </FormGroup>
                <p className={Classes.TEXT_MUTED}>{t("format-c.dialog.irreversible")}</p>
            </div>
            <div className={Classes.DIALOG_FOOTER}>
                <div className={Classes.DIALOG_FOOTER_ACTIONS}>
                    <Button
                        intent={Intent.DANGER}
                        icon="circle-arrow-up"
                        disabled={!password}
                        loading={working}
                        onClick={submit}
                        text={t("format-c.dialog.confirm")}
                    />
                    <Button
                        disabled={working}
                        onClick={onClose}
                        text={t("format-c.dialog.cancel")}
                    />
                </div>
            </div>
        </Dialog>
    );
}
