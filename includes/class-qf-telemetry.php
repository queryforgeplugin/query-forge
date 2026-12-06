<?php
/**
 * Opt-in anonymous usage telemetry.
 *
 * Nothing is transmitted unless the site administrator has explicitly clicked
 * Allow (consent option equals "granted"). No personally identifying data is
 * ever sent: see build_payload() for the complete, exhaustive list of fields.
 *
 * @package Query_Forge
 * @since   1.3.6.7
 */

namespace Query_Forge;

// phpcs:disable WordPress.WP.I18n.TextDomainMismatch -- Text domain must be lowercase per WordPress.org requirements, but PluginCheck expects directory name match.

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Consent, checkpoint events, weekly heartbeat, and transmission.
 */
class QF_Telemetry {

	/**
	 * Receiving endpoint.
	 */
	const ENDPOINT_URL = 'https://queryforgeplugin.com/api/telemetry/';

	/**
	 * Privacy page linked from the consent notice and settings.
	 */
	const PRIVACY_URL = 'https://queryforgeplugin.com/privacy.html';

	/**
	 * Update notification signup page (link only, no email is collected in the plugin).
	 */
	const UPDATES_URL = 'https://queryforgeplugin.com/updates.html';

	const OPTION_ID        = 'query_forge_telemetry_id';
	const OPTION_INSTALLED = 'query_forge_telemetry_installed';
	const OPTION_CONSENT   = 'query_forge_telemetry_consent';
	const OPTION_EVENTS    = 'query_forge_telemetry_events';
	const CRON_HOOK        = 'query_forge_telemetry_heartbeat';

	const CONSENT_GRANTED = 'granted';
	const CONSENT_DENIED  = 'denied';

	/**
	 * Checkpoint event keys, each sent at most once per install.
	 *
	 * @var string[]
	 */
	const EVENTS = [
		'activated',
		'builder_opened',
		'query_created',
		'query_returned_results',
		'query_returned_no_results',
		'query_placed',
	];

	/**
	 * Register WordPress hooks.
	 */
	public static function register_hooks(): void {
		add_action( self::CRON_HOOK, [ __CLASS__, 'send_heartbeat' ] );
		add_action( 'admin_init', [ __CLASS__, 'maybe_reschedule_heartbeat' ] );
		add_action( 'admin_notices', [ __CLASS__, 'render_consent_notice' ] );
		add_action( 'admin_enqueue_scripts', [ __CLASS__, 'enqueue_notice_script' ] );
		add_action( 'admin_post_query_forge_telemetry_consent', [ __CLASS__, 'handle_notice_choice' ] );
		add_action( 'admin_post_query_forge_telemetry_settings', [ __CLASS__, 'handle_settings_form' ] );
		add_action( 'wp_ajax_query_forge_telemetry_dismiss', [ __CLASS__, 'ajax_dismiss_notice' ] );
		add_action( 'wp_ajax_query_forge_telemetry_builder_opened', [ __CLASS__, 'ajax_builder_opened' ] );
		add_action( 'save_post', [ __CLASS__, 'detect_block_placement' ], 20, 2 );
		add_action( 'elementor/document/after_save', [ __CLASS__, 'detect_elementor_placement' ] );
	}

	/*
	 * ------------------------------------------------------------------
	 * Lifecycle
	 * ------------------------------------------------------------------
	 */

	/**
	 * Plugin activation: create the install identifier. Sends nothing unless consent already exists.
	 *
	 * On a reactivation (consent granted and "activated" already recorded), a heartbeat is sent
	 * straight away, so the install does not stay counted as deactivated until the next weekly heartbeat.
	 */
	public static function on_activation(): void {
		self::ensure_install_data();
		if ( self::is_granted() ) {
			$reactivated = self::has_fired( 'activated' );
			self::schedule_heartbeat();
			self::track( 'activated' );
			if ( $reactivated ) {
				self::send( 'heartbeat' );
			}
		}
	}

	/**
	 * Plugin deactivation: report it (only if consent is granted), then stop the heartbeat.
	 *
	 * Unlike checkpoints, "deactivated" is sent every time, so the receiving end can tell an
	 * install that was turned off apart from one that simply went quiet.
	 */
	public static function on_deactivation(): void {
		self::send( 'deactivated' );
		wp_clear_scheduled_hook( self::CRON_HOOK );
	}

	/**
	 * Create the random install UUID and install timestamp if missing.
	 *
	 * Also covers sites updated from an earlier version, where the activation hook does not run.
	 */
	private static function ensure_install_data(): void {
		if ( ! get_option( self::OPTION_ID ) ) {
			update_option( self::OPTION_ID, wp_generate_uuid4(), false );
		}
		if ( ! get_option( self::OPTION_INSTALLED ) ) {
			update_option( self::OPTION_INSTALLED, time(), false );
		}
	}

	/*
	 * ------------------------------------------------------------------
	 * Consent
	 * ------------------------------------------------------------------
	 */

	/**
	 * Current consent state.
	 *
	 * @return string "granted", "denied", or "" when not yet chosen.
	 */
	public static function get_consent(): string {
		$consent = get_option( self::OPTION_CONSENT, '' );
		return in_array( $consent, [ self::CONSENT_GRANTED, self::CONSENT_DENIED ], true ) ? $consent : '';
	}

	/**
	 * Whether the user has explicitly allowed telemetry.
	 *
	 * @return bool
	 */
	public static function is_granted(): bool {
		return self::CONSENT_GRANTED === self::get_consent();
	}

	/**
	 * Record a consent choice and apply its effects.
	 *
	 * @param bool $granted True for Allow, false for No thanks or dismissal.
	 */
	public static function set_consent( bool $granted ): void {
		if ( $granted ) {
			self::ensure_install_data();
			update_option( self::OPTION_CONSENT, self::CONSENT_GRANTED, true );
			self::schedule_heartbeat();
			self::track( 'activated' );
			return;
		}
		update_option( self::OPTION_CONSENT, self::CONSENT_DENIED, true );
		wp_clear_scheduled_hook( self::CRON_HOOK );
	}

	/*
	 * ------------------------------------------------------------------
	 * Consent notice (shown once; any choice is final)
	 * ------------------------------------------------------------------
	 */

	/**
	 * Whether the consent notice should render on this request.
	 *
	 * Shown only after the existing activation notice has been dismissed, so the two never appear together.
	 *
	 * @return bool
	 */
	private static function should_show_notice(): bool {
		return current_user_can( 'manage_options' )
			&& '' === self::get_consent()
			&& (bool) get_option( 'qf_notice_dismissed', false );
	}

	/**
	 * Render the consent notice.
	 */
	public static function render_consent_notice(): void {
		if ( ! self::should_show_notice() ) {
			return;
		}
		$allow_url = wp_nonce_url( admin_url( 'admin-post.php?action=query_forge_telemetry_consent&choice=allow' ), 'query_forge_telemetry_consent' );
		$deny_url  = wp_nonce_url( admin_url( 'admin-post.php?action=query_forge_telemetry_consent&choice=deny' ), 'query_forge_telemetry_consent' );
		?>
		<div class="notice notice-info is-dismissible qf-telemetry-notice" data-nonce="<?php echo esc_attr( wp_create_nonce( 'query_forge_telemetry_consent' ) ); ?>">
			<p>
				<strong><?php esc_html_e( 'Help improve Query Forge?', 'query-forge' ); ?></strong>
				<?php esc_html_e( 'Share anonymous usage data. No personal info is ever collected.', 'query-forge' ); ?>
				<a href="<?php echo esc_url( self::PRIVACY_URL ); ?>" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'What\'s shared?', 'query-forge' ); ?></a>
			</p>
			<p>
				<a href="<?php echo esc_url( $allow_url ); ?>" class="button button-primary"><?php esc_html_e( 'Allow', 'query-forge' ); ?></a>
				<a href="<?php echo esc_url( $deny_url ); ?>" class="button"><?php esc_html_e( 'No thanks', 'query-forge' ); ?></a>
			</p>
		</div>
		<?php
	}

	/**
	 * Inline script: closing the notice with X is recorded as No thanks.
	 */
	public static function enqueue_notice_script(): void {
		if ( ! self::should_show_notice() ) {
			return;
		}
		wp_enqueue_script( 'jquery' );
		wp_add_inline_script(
			'jquery',
			'jQuery(function($){$(document).on("click",".qf-telemetry-notice .notice-dismiss",function(){var n=$(this).closest(".qf-telemetry-notice").data("nonce");$.post(ajaxurl,{action:"query_forge_telemetry_dismiss",nonce:n});});});'
		);
	}

	/**
	 * Handle the Allow / No thanks buttons.
	 */
	public static function handle_notice_choice(): void {
		check_admin_referer( 'query_forge_telemetry_consent' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Permission denied.', 'query-forge' ), '', [ 'response' => 403 ] );
		}
		$choice = isset( $_GET['choice'] ) ? sanitize_key( wp_unslash( $_GET['choice'] ) ) : '';
		if ( 'allow' === $choice ) {
			self::set_consent( true );
		} elseif ( 'deny' === $choice ) {
			self::set_consent( false );
		}
		$redirect = wp_get_referer();
		wp_safe_redirect( $redirect ? $redirect : admin_url() );
		exit;
	}

	/**
	 * AJAX: notice closed with X. Treated exactly like No thanks.
	 */
	public static function ajax_dismiss_notice(): void {
		check_ajax_referer( 'query_forge_telemetry_consent', 'nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_send_json_error( [ 'message' => __( 'Permission denied.', 'query-forge' ) ], 403 );
		}
		if ( '' === self::get_consent() ) {
			self::set_consent( false );
		}
		wp_send_json_success();
	}

	/**
	 * Handle the opt-in / opt-out control on the Privacy settings tab.
	 */
	public static function handle_settings_form(): void {
		check_admin_referer( 'query_forge_telemetry_settings', 'query_forge_telemetry_nonce' );
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Permission denied.', 'query-forge' ), '', [ 'response' => 403 ] );
		}
		self::set_consent( ! empty( $_POST['qf_telemetry_enabled'] ) );
		wp_safe_redirect( add_query_arg( 'qf_message', 'privacy_saved', QF_Admin_Settings::admin_page_url( QF_Admin_Settings::TAB_PRIVACY ) ) );
		exit;
	}

	/*
	 * ------------------------------------------------------------------
	 * Checkpoint events
	 * ------------------------------------------------------------------
	 */

	/**
	 * Checkpoints already recorded on this install.
	 *
	 * @return string[]
	 */
	public static function get_fired_events(): array {
		$fired = get_option( self::OPTION_EVENTS, [] );
		return is_array( $fired ) ? array_values( array_intersect( self::EVENTS, $fired ) ) : [];
	}

	/**
	 * Whether a checkpoint has already been recorded.
	 *
	 * @param string $event Event key.
	 * @return bool
	 */
	public static function has_fired( string $event ): bool {
		return in_array( $event, self::get_fired_events(), true );
	}

	/**
	 * Record a checkpoint once per install, and send it if consent has been granted.
	 *
	 * Checkpoints reached before consent are recorded locally only. They are never sent
	 * individually, and are reported in the heartbeat's events_fired once consent is granted.
	 *
	 * @param string $event Event key from self::EVENTS.
	 */
	public static function track( string $event ): void {
		if ( ! in_array( $event, self::EVENTS, true ) || self::has_fired( $event ) ) {
			return;
		}
		$fired   = self::get_fired_events();
		$fired[] = $event;
		update_option( self::OPTION_EVENTS, $fired, true );
		self::send( $event );
	}

	/**
	 * AJAX: the query builder was opened.
	 */
	public static function ajax_builder_opened(): void {
		check_ajax_referer( 'query_forge_nonce', 'nonce' );
		if ( ! current_user_can( 'edit_posts' ) ) {
			wp_send_json_error( [ 'message' => __( 'Permission denied.', 'query-forge' ) ], 403 );
		}
		self::track( 'builder_opened' );
		wp_send_json_success();
	}

	/**
	 * Detect a Query Forge block saved into a post.
	 *
	 * @param int      $post_id Post ID.
	 * @param \WP_Post $post    Post object.
	 */
	public static function detect_block_placement( $post_id, $post ): void {
		if ( self::has_fired( 'query_placed' ) || wp_is_post_revision( $post_id ) || wp_is_post_autosave( $post_id ) ) {
			return;
		}
		if ( ! $post instanceof \WP_Post || 'auto-draft' === $post->post_status ) {
			return;
		}
		if ( has_block( 'query-forge/builder', $post ) ) {
			self::track( 'query_placed' );
		}
	}

	/**
	 * Detect a Query Forge widget saved into an Elementor document.
	 *
	 * @param object $document Elementor document.
	 */
	public static function detect_elementor_placement( $document ): void {
		if ( self::has_fired( 'query_placed' ) || ! is_object( $document ) || ! method_exists( $document, 'get_main_id' ) ) {
			return;
		}
		$data = get_post_meta( (int) $document->get_main_id(), '_elementor_data', true );
		if ( is_string( $data ) && false !== strpos( $data, '"widgetType":"qf_smart_loop_grid"' ) ) {
			self::track( 'query_placed' );
		}
	}

	/*
	 * ------------------------------------------------------------------
	 * Weekly heartbeat
	 * ------------------------------------------------------------------
	 */

	/**
	 * Schedule the weekly heartbeat if consent is granted and it is not already scheduled.
	 */
	private static function schedule_heartbeat(): void {
		if ( self::is_granted() && ! wp_next_scheduled( self::CRON_HOOK ) ) {
			wp_schedule_event( time() + WEEK_IN_SECONDS, 'weekly', self::CRON_HOOK );
		}
	}

	/**
	 * Re-register the heartbeat defensively if it has been lost.
	 */
	public static function maybe_reschedule_heartbeat(): void {
		self::schedule_heartbeat();
	}

	/**
	 * Cron callback: send the weekly heartbeat.
	 */
	public static function send_heartbeat(): void {
		if ( ! self::is_granted() ) {
			wp_clear_scheduled_hook( self::CRON_HOOK );
			return;
		}
		self::send( 'heartbeat' );
	}

	/*
	 * ------------------------------------------------------------------
	 * Transmission
	 * ------------------------------------------------------------------
	 */

	/**
	 * Build the payload. This is the complete list of fields sent; nothing else is ever included.
	 *
	 * @param string $event Event key, "heartbeat", or "deactivated".
	 * @return array<string, mixed>
	 */
	private static function build_payload( string $event ): array {
		$installed = (int) get_option( self::OPTION_INSTALLED, time() );
		$payload   = [
			'install_id'         => (string) get_option( self::OPTION_ID, '' ),
			'event'              => $event,
			'plugin_version'     => QUERY_FORGE_VERSION,
			'wp_version'         => get_bloginfo( 'version' ),
			'php_version'        => PHP_VERSION,
			'locale'             => get_locale(),
			'is_multisite'       => is_multisite(),
			'days_since_install' => max( 0, (int) floor( ( time() - $installed ) / DAY_IN_SECONDS ) ),
		];
		if ( 'heartbeat' === $event ) {
			$payload['events_fired'] = self::get_fired_events();
		}
		return $payload;
	}

	/**
	 * Send one payload. Non-blocking, short timeout, fails silently, never retries.
	 *
	 * Makes no request at all unless consent is granted.
	 *
	 * @param string $event Event key, "heartbeat", or "deactivated".
	 */
	private static function send( string $event ): void {
		if ( ! self::is_granted() ) {
			return;
		}
		self::ensure_install_data();
		wp_remote_post(
			self::ENDPOINT_URL,
			[
				'blocking'    => false,
				'timeout'     => 3,
				'redirection' => 0,
				// Override the default user agent, which would otherwise include the site URL.
				'user-agent'  => 'QueryForge/' . QUERY_FORGE_VERSION,
				'headers'     => [ 'Content-Type' => 'application/json' ],
				'body'        => wp_json_encode( self::build_payload( $event ) ),
				'data_format' => 'body',
			]
		);
	}
}
