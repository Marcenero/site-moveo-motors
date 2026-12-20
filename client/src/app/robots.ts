import type { MetadataRoute } from "next";

import { getSiteUrl } from "../lib/env.server";
import { isPublicDeploy } from "../lib/deploy";

export default function robots(): MetadataRoute.Robots {
    const isProduction = isPublicDeploy();

    if (!isProduction) {
        return {
            rules: {
                userAgent: "*",
                disallow: "/",
            }
        };
    }

    const siteUrl = getSiteUrl();

    return {
        rules: {
            userAgent: "*",
            allow: "/",
            disallow: ["/admin$", "/admin/", "/api/admin/", "/auth/"],
        },
        sitemap: `${siteUrl}/sitemap.xml`,
    };
}
