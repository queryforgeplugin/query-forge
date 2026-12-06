<?php
/**
 * Fired when the plugin is uninstalled.
 * Removes saved query options and telemetry data created by the plugin.
 *
 * @package Query_Forge
 * @since   1.0.0
 */

if ( ! defined( 'WP_UNINSTALL_PLUGIN' ) ) {
	exit;
}

$saved_queries = get_option( 'query_forge_saved_queries', [] );
if ( is_array( $saved_queries ) ) {
	foreach ( $saved_queries as $query_id => $meta ) {
		delete_option( $query_id );
	}
}
delete_option( 'query_forge_saved_queries' );

// Telemetry: remove all options and the scheduled heartbeat. No final ping is sent.
delete_option( 'query_forge_telemetry_id' );
delete_option( 'query_forge_telemetry_installed' );
delete_option( 'query_forge_telemetry_consent' );
delete_option( 'query_forge_telemetry_events' );
wp_clear_scheduled_hook( 'query_forge_telemetry_heartbeat' );
