import * as React from "react";
import styled from "styled-components";
import { Button, Card, Classes, Dialog, Elevation, InputGroup, Intent } from "@blueprintjs/core";
import { useState as useHookState } from "@hookstate/core";
import { SHOW_ADD_VAULT } from "../state/addVault";
import {
    RemoteFileBrowser,
    cancelDropboxSignIn,
    connectRemote,
    disconnectRemote,
    signInToDropbox
} from "../actions/remote";
import { FileChooser } from "./standalone/FileChooser";
import { addNewVaultTarget, getFileVaultParameters } from "../actions/addVault";
import { showError } from "../services/notifications";
import { getIconForProvider } from "../library/icons";
import { t } from "../../shared/i18n/trans";
import { DatasourceConfig, SourceType } from "../types";

const { useCallback, useEffect, useState } = React;

/** POSIX-style join for Dropbox paths */
function joinRemotePath(parent: string, name: string): string {
    const parts = `${parent}/${name}`.split("/").filter((part) => part.length > 0 && part !== ".");
    const out: Array<string> = [];
    for (const part of parts) {
        if (part === "..") out.pop();
        else out.push(part);
    }
    return `/${out.join("/")}`;
}

const EMPTY_DATASOURCE_CONFIG: DatasourceConfig = { type: null };
const PAGE_TYPE = "type";
const PAGE_AUTH = "auth";
const PAGE_CHOOSE = "choose";
const PAGE_CONFIRM = "confirm";

const VAULT_TYPES = [
    {
        i18n: "source-type.file",
        type: SourceType.File,
        icon: getIconForProvider(SourceType.File)
    },
    {
        i18n: "source-type.dropbox",
        type: SourceType.Dropbox,
        icon: getIconForProvider(SourceType.Dropbox)
    }
];

const DialogFreeWidth = styled(Dialog)`
    width: auto !important;
`;
const LoadingContainer = styled.div`
    width: 460px;
    height: 300px;
    display: flex;
    flex-direction: row;
    justify-content: center;
    align-items: center;
`;
const TypeIcons = styled.div`
    margin: 18px 30px;
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: flex-start;
`;
const TypeIcon = styled(Card)`
    flex: 0 0 auto;
    width: 110px;
    margin: 8px;
    padding: 5px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;
`;
const TypeIconImage = styled.img`
    width: 80%;
    height: auto;
`;
const TypeText = styled.div`
    margin-top: 3px;
    width: 100%;
    text-align: center;
    color: grey;
`;
export function AddVaultMenu() {
    const showAddVault = useHookState(SHOW_ADD_VAULT);
    const [previousShowAddVault, setPreviousShowAddVault] = useState(false);
    const [currentPage, setCurrentPage] = useState(PAGE_TYPE);
    const [selectedType, setSelectedType] = useState<SourceType | null>(null);
    const [selectedRemotePath, setSelectedRemotePath] = useState<string | null>(null);
    const [datasourcePayload, setDatasourcePayload] = useState<DatasourceConfig>({
        ...EMPTY_DATASOURCE_CONFIG
    });
    const [fsInstance, setFsInstance] = useState<RemoteFileBrowser | null>(null);
    const [createNew, setCreateNew] = useState(false);
    const [vaultPassword, setVaultPassword] = useState("");
    const [vaultFilenameOverride, setVaultFilenameOverride] = useState<string | null>(null);
    useEffect(() => {
        const newValue = showAddVault.get();
        if (previousShowAddVault !== newValue) {
            setPreviousShowAddVault(showAddVault.get());
            if (newValue) {
                setCurrentPage(PAGE_TYPE);
            }
        }
    }, [showAddVault.get(), previousShowAddVault]);
    const close = useCallback(() => {
        showAddVault.set(false);
        cancelDropboxSignIn().catch(() => {});
        setFsInstance((current) => {
            disconnectRemote(current).catch(() => {});
            return null;
        });
        setCurrentPage(PAGE_TYPE);
        setDatasourcePayload({ ...EMPTY_DATASOURCE_CONFIG });
        setVaultPassword("");
        setVaultFilenameOverride(null);
    }, []);
    const handleVaultTypeClick = useCallback(
        async (type) => {
            setSelectedType(type);
            if (type === SourceType.File) {
                setCurrentPage(PAGE_AUTH);
                const result = await getFileVaultParameters();
                if (!result) {
                    close();
                    return;
                }
                const { filename, createNew } = result;
                if (!filename) {
                    close();
                    return;
                }
                setDatasourcePayload({
                    ...datasourcePayload,
                    type,
                    path: filename
                });
                setCreateNew(createNew);
                setCurrentPage(PAGE_CONFIRM);
            } else if (type === SourceType.Dropbox) {
                setCurrentPage(PAGE_AUTH);
                let signIn = null;
                try {
                    signIn = await signInToDropbox();
                    if (signIn) {
                        setFsInstance(await connectRemote(type, { token: signIn.token }));
                    }
                } catch (err) {
                    showError(err.message);
                }
                if (!signIn) {
                    close();
                    return;
                }
                setDatasourcePayload({
                    ...datasourcePayload,
                    type,
                    token: signIn.token,
                    refreshToken: signIn.refreshToken,
                    appKey: signIn.appKey
                });
                setCurrentPage(PAGE_CHOOSE);
            }
        },
        [datasourcePayload]
    );
    const handleSelectedPathChange = useCallback(
        (
            parentIdentifier: string | number | null,
            identifier: string,
            isNew: boolean,
            fileName: string | null
        ) => {
            if (!identifier) {
                setSelectedRemotePath(null);
            } else {
                setSelectedRemotePath(joinRemotePath(String(parentIdentifier || "/"), identifier));
            }
            setCreateNew(isNew);
        },
        [selectedType]
    );
    const handleVaultFileSelect = useCallback(() => {
        if (selectedType === SourceType.Dropbox) {
            setDatasourcePayload({
                ...datasourcePayload,
                path: selectedRemotePath
            });
            setCurrentPage(PAGE_CONFIRM);
        }
    }, [selectedRemotePath, selectedType, datasourcePayload]);
    const handleFinalConfirm = useCallback(async () => {
        const datasource = { ...datasourcePayload };
        addNewVaultTarget(datasource, vaultPassword, createNew, vaultFilenameOverride);
        close(); // This also clears sensitive state items
    }, [datasourcePayload, vaultPassword, selectedType, selectedRemotePath, createNew]);
    // Pages
    const pageType = () => (
        <>
            <p>{t("add-vault-menu.choose-type-prompt")}</p>
            <TypeIcons>
                {VAULT_TYPES.map((vaultType) => (
                    <TypeIcon
                        key={vaultType.type}
                        interactive
                        elevation={Elevation.TWO}
                        onClick={() => handleVaultTypeClick(vaultType.type)}
                    >
                        <TypeIconImage src={vaultType.icon} />
                        <TypeText>{t(vaultType.i18n)}</TypeText>
                    </TypeIcon>
                ))}
            </TypeIcons>
        </>
    );
    const pageAuth = () => (
        <>
            {selectedType === SourceType.File && (
                <LoadingContainer>
                    <i>{t("add-vault-menu.loader.file-prompt")}</i>
                </LoadingContainer>
            )}
            {selectedType === SourceType.Dropbox && (
                <LoadingContainer>
                    <i>{t("add-vault-menu.loader.dropbox-auth")}</i>
                </LoadingContainer>
            )}
        </>
    );
    const pageChoose = () => (
        <>
            <p>{t("add-vault-menu.choose-file-prompt")}</p>
            <FileChooser callback={handleSelectedPathChange} fsInterface={fsInstance} />
        </>
    );
    const pageConfirm = () => (
        <>
            {createNew && <p>{t("add-vault-menu.confirm.new-password")}</p>}
            {!createNew && <p>{t("add-vault-menu.confirm.existing-password")}</p>}
            <InputGroup
                id="password"
                placeholder={t("add-vault-menu.confirm.password-placeholder")}
                type="password"
                value={vaultPassword}
                onChange={(evt) => setVaultPassword(evt.target.value)}
                autoFocus
            />
        </>
    );
    // Output
    return (
        <DialogFreeWidth isOpen={showAddVault.get()} onClose={close}>
            <div className={Classes.DIALOG_HEADER}>{t("add-vault-menu.title")}</div>
            <div className={Classes.DIALOG_BODY}>
                {currentPage === PAGE_TYPE && pageType()}
                {currentPage === PAGE_AUTH && pageAuth()}
                {currentPage === PAGE_CHOOSE && pageChoose()}
                {currentPage === PAGE_CONFIRM && pageConfirm()}
            </div>
            <div className={Classes.DIALOG_FOOTER}>
                <div className={Classes.DIALOG_FOOTER_ACTIONS}>
                    {currentPage === PAGE_CHOOSE && (
                        <Button
                            disabled={!selectedRemotePath}
                            intent={Intent.PRIMARY}
                            onClick={handleVaultFileSelect}
                            title={t("add-vault-menu.page-choose-next-title")}
                        >
                            {t("add-vault-menu.page-choose-next")}
                        </Button>
                    )}
                    {currentPage === PAGE_CONFIRM && (
                        <Button
                            disabled={vaultPassword.length === 0}
                            intent={Intent.PRIMARY}
                            onClick={handleFinalConfirm}
                            title={t("add-vault-menu.page-confirm-finish-title")}
                        >
                            {t("add-vault-menu.page-confirm-finish")}
                        </Button>
                    )}
                    <Button onClick={close} title={t("add-vault-menu.page-confirm-cancel-title")}>
                        {t("add-vault-menu.page-confirm-cancel")}
                    </Button>
                </div>
            </div>
        </DialogFreeWidth>
    );
}
