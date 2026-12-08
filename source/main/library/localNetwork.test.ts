import { isLocalNetworkHost } from "./localNetwork";

describe("isLocalNetworkHost", () => {
    it("accepts this machine and private networks", () => {
        for (const host of [
            "localhost",
            "nas.local",
            "nas.lan",
            "box.home.arpa",
            "127.0.0.1",
            "10.1.2.3",
            "172.16.0.1",
            "172.31.255.255",
            "192.168.1.20",
            "100.101.102.103",
            "[::1]",
            "fd12:3456::1",
            "fe80::1",
            "::ffff:192.168.0.2"
        ]) {
            expect([host, isLocalNetworkHost(host)]).toEqual([host, true]);
        }
    });

    it("refuses public hosts and look-alikes", () => {
        for (const host of [
            "example.com",
            "localhost.example.com",
            "local",
            "8.8.8.8",
            "172.32.0.1",
            "192.169.0.1",
            "100.128.0.1",
            "2001:db8::1",
            "::ffff:8.8.8.8",
            "192.168.1.20.nip.io"
        ]) {
            expect([host, isLocalNetworkHost(host)]).toEqual([host, false]);
        }
    });
});
