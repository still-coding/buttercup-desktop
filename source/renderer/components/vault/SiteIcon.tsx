import React from "react";
import { DEFAULT_ENTRY_TYPE, EntryType } from "buttercup";
import ICON_LOGIN from "../../../../resources/images/login.png";
import ICON_WEBSITE from "../../../../resources/images/website.png";
import ICON_NOTE from "../../../../resources/images/note.png";
import ICON_SSH from "../../../../resources/images/ssh.png";
import ICON_CREDITCARD from "../../../../resources/images/credit-card.png";

// Entry icons are built in. Site icons used to be fetched from the closed
// upstream project's server, which learned every site the user has an
// account on (audit 2026-12-08, finding 4); the page can't fetch at all now.
const ICON_TYPES = {
    [EntryType.Login]: ICON_LOGIN,
    [EntryType.Website]: ICON_WEBSITE,
    [EntryType.SSHKey]: ICON_SSH,
    [EntryType.Note]: ICON_NOTE,
    [EntryType.CreditCard]: ICON_CREDITCARD
};

export function SiteIcon(props: { className?: string; domain?: string | null; type?: EntryType }) {
    const { className, type = DEFAULT_ENTRY_TYPE } = props;
    return (
        <div className={className}>
            <img src={ICON_TYPES[type] || ICON_TYPES[DEFAULT_ENTRY_TYPE]} />
        </div>
    );
}
